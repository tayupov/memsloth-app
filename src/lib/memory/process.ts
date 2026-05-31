import OpenAI from "openai";
import { RawDocument, Memory } from "@prisma/client";
import { db } from "@/lib/db";
import { embed } from "./embed";
import { extractAndLinkEntities } from "./entities";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface Insight {
  content: string;
  tags: string[];
}

const SYSTEM_PROMPT = `Extract discrete, self-contained insights from the user's content.
Only extract as many insights as the content genuinely contains — do not split a single fact into variations.
If the content is one clear fact, return exactly one insight.
Each insight must stand alone and be useful for future reference without surrounding context.
Return JSON: {"insights": [{"content": "...", "tags": ["tag1", "tag2"]}]}`;

export async function processDocument(rawDocument: RawDocument): Promise<Memory[]> {
  if (rawDocument.processedAt) return [];

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: rawDocument.content },
    ],
    response_format: { type: "json_object" },
  });

  const parsed = JSON.parse(response.choices[0].message.content ?? "{}");
  const insights: Insight[] = Array.isArray(parsed.insights) ? parsed.insights : [];

  const memories: Memory[] = [];

  for (const insight of insights) {
    const embedding = await embed(insight.content);
    const embeddingLiteral = `[${embedding.join(",")}]`;
    const id = crypto.randomUUID();

    await db.$executeRaw`
      INSERT INTO "Memory" (id, content, tags, embedding, "workspaceId", "createdAt", "updatedAt")
      VALUES (
        ${id},
        ${insight.content},
        ${insight.tags}::text[],
        ${embeddingLiteral}::vector,
        ${rawDocument.workspaceId},
        now(),
        now()
      )
    `;

    await db.memorySource.create({
      data: { memoryId: id, rawDocumentId: rawDocument.id },
    });

    const memory = await db.memory.findUniqueOrThrow({ where: { id } });
    memories.push(memory);
  }

  await extractAndLinkEntities(
    rawDocument.content,
    rawDocument.workspaceId,
    memories.map((m) => m.id)
  );

  await db.rawDocument.update({
    where: { id: rawDocument.id },
    data: { processedAt: new Date(), status: "DONE" },
  });

  return memories;
}

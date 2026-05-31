import OpenAI from "openai";
import { EntityType } from "@prisma/client";
import { db } from "@/lib/db";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const ENTITY_SYSTEM_PROMPT = `Extract named entities that are clearly and specifically identified in the content.
- Use full names where identifiable (e.g. "Alice Chen" not "Alice")
- Use official company names (e.g. "OpenAI" not "openai")
- Normalise project names to how they appear in the text
- Omit generic terms, roles, or categories — only extract specific named things
- Return only as many entities as genuinely appear; zero is valid
- Respond only with JSON matching this shape, no preamble or markdown fences:
{"entities": [{"name": "...", "type": "PERSON"|"PROJECT"|"COMPANY"|"TECHNOLOGY"|"LOCATION"}]}`;

export async function extractAndLinkEntities(
  content: string,
  workspaceId: string,
  memoryIds: string[]
): Promise<number> {
  if (memoryIds.length === 0) return 0;

  let rawEntities: Array<{ name: string; type: string }> = [];
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: ENTITY_SYSTEM_PROMPT },
        { role: "user", content },
      ],
      response_format: { type: "json_object" },
    });
    const parsed = JSON.parse(response.choices[0].message.content ?? "{}");
    rawEntities = Array.isArray(parsed.entities) ? parsed.entities : [];
  } catch (err) {
    console.error("Entity extraction failed:", err);
    return 0;
  }

  let linked = 0;
  for (const entity of rawEntities) {
    try {
      const name = entity.name.trim().replace(/\s+/g, " ");
      const type = entity.type as EntityType;
      const upserted = await db.entity.upsert({
        where: { workspaceId_name_type: { workspaceId, name, type } },
        create: { workspaceId, name, type },
        update: { updatedAt: new Date() },
      });
      await db.memoryEntity.createMany({
        data: memoryIds.map((memoryId) => ({ memoryId, entityId: upserted.id })),
        skipDuplicates: true,
      });
      linked++;
    } catch (err) {
      console.error(`Entity upsert failed for "${entity.name}":`, err);
    }
  }

  return linked;
}

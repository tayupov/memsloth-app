import { db } from "@/lib/db";
import { ingest } from "@/lib/memory/ingest";

const NOTION_VERSION = "2022-06-28";

export interface NotionConfig {
  accessToken: string;
  botId: string;
  notionWorkspaceId: string;
  notionWorkspaceName: string;
  notionWorkspaceIcon?: string;
  lastSyncAt?: string;
}

interface NotionRichText {
  plain_text: string;
}

interface NotionBlock {
  type: string;
  paragraph?: { rich_text: NotionRichText[] };
  quote?: { rich_text: NotionRichText[] };
  callout?: { rich_text: NotionRichText[] };
  heading_1?: { rich_text: NotionRichText[] };
  heading_2?: { rich_text: NotionRichText[] };
  heading_3?: { rich_text: NotionRichText[] };
  bulleted_list_item?: { rich_text: NotionRichText[] };
  numbered_list_item?: { rich_text: NotionRichText[] };
  toggle?: { rich_text: NotionRichText[] };
  code?: { rich_text: NotionRichText[] };
  divider?: Record<string, never>;
}

function notionHeaders(accessToken: string): Record<string, string> {
  return {
    Authorization: `Bearer ${accessToken}`,
    "Notion-Version": NOTION_VERSION,
    "Content-Type": "application/json",
  };
}

export async function fetchNotionPages(
  accessToken: string
): Promise<Array<{ id: string; title: string }>> {
  const pages: Array<{ id: string; title: string }> = [];
  let startCursor: string | undefined;
  const cap = 200;

  do {
    const body: Record<string, unknown> = {
      filter: { value: "page", property: "object" },
      sort: { direction: "ascending", timestamp: "last_edited_time" },
      page_size: 100,
    };
    if (startCursor) body.start_cursor = startCursor;

    const res = await fetch("https://api.notion.com/v1/search", {
      method: "POST",
      headers: notionHeaders(accessToken),
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error(`Notion search failed (${res.status})`);

    const data = await res.json();

    for (const result of data.results ?? []) {
      const title = extractPageTitle(result);
      pages.push({ id: result.id as string, title });
      if (pages.length >= cap) break;
    }

    startCursor = data.has_more ? (data.next_cursor as string) : undefined;
  } while (startCursor && pages.length < cap);

  return pages;
}

function extractPageTitle(page: Record<string, unknown>): string {
  try {
    const props = page.properties as Record<string, unknown> | undefined;
    if (!props) return "Untitled";

    // Try common title property names
    for (const key of ["title", "Name", "Title"]) {
      const prop = props[key] as { title?: NotionRichText[] } | undefined;
      if (prop?.title && prop.title.length > 0) {
        return prop.title.map((t) => t.plain_text).join("") || "Untitled";
      }
    }

    // Fall back to first title-type property
    for (const prop of Object.values(props)) {
      const p = prop as { type?: string; title?: NotionRichText[] };
      if (p.type === "title" && p.title && p.title.length > 0) {
        return p.title.map((t) => t.plain_text).join("") || "Untitled";
      }
    }
  } catch {
    // ignore
  }
  return "Untitled";
}

export async function fetchPageBlocks(
  accessToken: string,
  pageId: string
): Promise<NotionBlock[]> {
  const blocks: NotionBlock[] = [];
  let startCursor: string | undefined;

  do {
    const url = new URL(`https://api.notion.com/v1/blocks/${pageId}/children`);
    url.searchParams.set("page_size", "100");
    if (startCursor) url.searchParams.set("start_cursor", startCursor);

    const res = await fetch(url.toString(), {
      headers: notionHeaders(accessToken),
    });

    if (!res.ok) throw new Error(`Notion blocks failed (${res.status})`);

    const data = await res.json();
    blocks.push(...((data.results ?? []) as NotionBlock[]));
    startCursor = data.has_more ? (data.next_cursor as string) : undefined;
  } while (startCursor);

  return blocks;
}

function richText(parts: NotionRichText[] | undefined): string {
  return (parts ?? []).map((t) => t.plain_text).join("");
}

export function blocksToText(blocks: NotionBlock[]): string {
  const lines: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case "paragraph":
        lines.push(richText(block.paragraph?.rich_text));
        break;
      case "quote":
        lines.push(richText(block.quote?.rich_text));
        break;
      case "callout":
        lines.push(richText(block.callout?.rich_text));
        break;
      case "heading_1":
        lines.push(`## ${richText(block.heading_1?.rich_text)}`);
        break;
      case "heading_2":
        lines.push(`### ${richText(block.heading_2?.rich_text)}`);
        break;
      case "heading_3":
        lines.push(`#### ${richText(block.heading_3?.rich_text)}`);
        break;
      case "bulleted_list_item":
        lines.push(`- ${richText(block.bulleted_list_item?.rich_text)}`);
        break;
      case "numbered_list_item":
        lines.push(`- ${richText(block.numbered_list_item?.rich_text)}`);
        break;
      case "toggle":
        lines.push(richText(block.toggle?.rich_text));
        break;
      case "code":
        lines.push(`\`${richText(block.code?.rich_text)}\``);
        break;
      case "divider":
        lines.push("---");
        break;
      default:
        break;
    }
  }

  // Collapse runs of 3+ blank lines to 2
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}

export async function syncNotion(
  workspaceId: string
): Promise<{ pagesFound: number; ingested: number }> {
  console.log(`[notion:sync] starting for workspace ${workspaceId}`);

  const integration = await db.integration.findUnique({
    where: { workspaceId_type: { workspaceId, type: "NOTION" } },
  });

  if (!integration) {
    console.log(`[notion:sync] no integration found, skipping`);
    return { pagesFound: 0, ingested: 0 };
  }

  const config = integration.config as unknown as NotionConfig;

  const pages = await fetchNotionPages(config.accessToken);

  if (pages.length === 0) {
    console.log(`[notion:sync] no accessible pages found, skipping`);
    return { pagesFound: 0, ingested: 0 };
  }

  console.log(`[notion:sync] ${pages.length} page(s) accessible: ${pages.map((p) => p.title).join(", ")}`);

  let pagesFound = pages.length;
  let ingested = 0;

  for (const page of pages) {
    try {
      console.log(`[notion:sync] fetching blocks for "${page.title}" (${page.id})`);
      const blocks = await fetchPageBlocks(config.accessToken, page.id);
      const bodyText = blocksToText(blocks);

      if (!bodyText.trim()) {
        console.log(`[notion:sync]   skipped (empty content)`);
        continue;
      }

      const content = `# ${page.title}\n\n${bodyText}`;

      await ingest({
        workspaceId,
        sourceType: "NOTION",
        sourceId: page.id,
        content,
        metadata: { title: page.title },
      });
      console.log(`[notion:sync]   ingested "${page.title}"`);
      ingested++;
    } catch (err) {
      console.error(`[notion:sync] failed for page "${page.title}":`, err);
    }
  }

  await db.integration.update({
    where: { id: integration.id },
    data: { config: { ...config, lastSyncAt: new Date().toISOString() } as object },
  });

  console.log(`[notion:sync] done — ${ingested} document(s) ingested`);
  return { pagesFound, ingested };
}

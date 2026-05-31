import { db } from "@/lib/db";
import { ingest } from "@/lib/memory/ingest";

interface SlackConfig {
  accessToken: string;
  teamId: string;
  teamName: string;
  lastSyncAt?: string;
  channels?: Array<{ id: string; name: string }>;
}

interface SlackMessage {
  ts: string;
  user?: string;
  text?: string;
  subtype?: string;
  reply_count?: number;
  thread_ts?: string;
}

export async function getSlackChannels(
  accessToken: string
): Promise<Array<{ id: string; name: string }>> {
  const channels: Array<{ id: string; name: string }> = [];
  let cursor: string | undefined;

  do {
    const params = new URLSearchParams({
      types: "public_channel,private_channel",
      limit: "200",
      exclude_archived: "true",
    });
    if (cursor) params.set("cursor", cursor);

    const res = await fetch(`https://slack.com/api/conversations.list?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) throw new Error(`conversations.list failed (${res.status})`);

    const data = await res.json();
    if (!data.ok) throw new Error(`Slack API error: ${data.error}`);

    for (const ch of data.channels ?? []) {
      channels.push({ id: ch.id as string, name: ch.name as string });
    }

    cursor = data.response_metadata?.next_cursor || undefined;
  } while (cursor);

  return channels;
}

async function joinChannel(accessToken: string, channelId: string): Promise<void> {
  const res = await fetch("https://slack.com/api/conversations.join", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ channel: channelId }),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`conversations.join failed: ${data.error}`);
}

async function fetchChannelHistory(
  accessToken: string,
  channelId: string,
  oldest: string
): Promise<SlackMessage[]> {
  const messages: SlackMessage[] = [];
  let cursor: string | undefined;
  let joined = false;

  while (true) {
    const params = new URLSearchParams({ channel: channelId, oldest, limit: "200" });
    if (cursor) params.set("cursor", cursor);

    const res = await fetch(`https://slack.com/api/conversations.history?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) throw new Error(`conversations.history failed (${res.status})`);

    const data = await res.json();

    if (!data.ok && data.error === "not_in_channel" && !joined) {
      console.log(`[slack:sync] not in channel ${channelId}, attempting to join`);
      await joinChannel(accessToken, channelId);
      joined = true;
      continue;
    }

    if (!data.ok) throw new Error(`Slack API error: ${data.error}`);

    messages.push(...((data.messages ?? []) as SlackMessage[]));
    if (!data.has_more) break;
    cursor = data.response_metadata?.next_cursor as string;
  }

  return messages;
}

async function fetchThreadReplies(
  accessToken: string,
  channelId: string,
  threadTs: string
): Promise<SlackMessage[]> {
  const allMessages: SlackMessage[] = [];
  let cursor: string | undefined;

  do {
    const params = new URLSearchParams({ channel: channelId, ts: threadTs, limit: "200" });
    if (cursor) params.set("cursor", cursor);

    const res = await fetch(`https://slack.com/api/conversations.replies?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) throw new Error(`conversations.replies failed (${res.status})`);

    const data = await res.json();
    if (!data.ok) throw new Error(`Slack API error: ${data.error}`);

    allMessages.push(...((data.messages ?? []) as SlackMessage[]));
    cursor = data.has_more ? (data.response_metadata?.next_cursor as string) : undefined;
  } while (cursor);

  return allMessages;
}

async function resolveUserNames(
  accessToken: string,
  userIds: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const unique = [...new Set(userIds.filter(Boolean))];

  await Promise.all(
    unique.map(async (id) => {
      try {
        const res = await fetch(`https://slack.com/api/users.info?user=${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await res.json();
        if (data.ok) {
          const profile = data.user?.profile;
          const name =
            profile?.display_name ||
            profile?.real_name ||
            data.user?.name ||
            id;
          map.set(id, name);
        }
      } catch {
        // fall back to user ID
      }
    })
  );

  return map;
}

function formatMessages(messages: SlackMessage[], names: Map<string, string>, channelName: string): string {
  return messages
    .map((m) => {
      const name = m.user ? (names.get(m.user) ?? m.user) : "unknown";
      return `(#${channelName}) ${name}: ${m.text ?? ""}`;
    })
    .join("\n");
}

export async function syncSlack(workspaceId: string): Promise<{ messagesFound: number; ingested: number }> {
  console.log(`[slack:sync] starting for workspace ${workspaceId}`);

  const integration = await db.integration.findUnique({
    where: { workspaceId_type: { workspaceId, type: "SLACK" } },
  });

  if (!integration) {
    console.log(`[slack:sync] no integration found, skipping`);
    return { messagesFound: 0, ingested: 0 };
  }

  const config = integration.config as unknown as SlackConfig;
  const channels = config.channels ?? [];

  if (channels.length === 0) {
    console.log(`[slack:sync] no channels configured, skipping`);
    return { messagesFound: 0, ingested: 0 };
  }

  const oldest = config.lastSyncAt
    ? String(new Date(config.lastSyncAt).getTime() / 1000)
    : "0";

  console.log(`[slack:sync] lastSyncAt=${config.lastSyncAt ?? "never"} oldest=${oldest}`);
  console.log(`[slack:sync] channels: ${channels.map((c) => `#${c.name}`).join(", ")}`);

  let messagesFound = 0;
  let ingested = 0;

  for (const channel of channels) {
    try {
      console.log(`[slack:sync] fetching history for #${channel.name} (${channel.id})`);
      const messages = await fetchChannelHistory(config.accessToken, channel.id, oldest);
      console.log(`[slack:sync] #${channel.name}: ${messages.length} message(s) returned`);

      const allUserIds = messages.map((m) => m.user ?? "");
      const names = await resolveUserNames(config.accessToken, allUserIds);

      const candidates = messages.filter((m) => !m.subtype);
      messagesFound += candidates.length;

      for (const msg of candidates) {
        try {
          let content: string;
          const sourceId = `${channel.id}-${msg.ts}`;

          if (msg.reply_count && msg.reply_count > 0) {
            console.log(`[slack:sync]   thread ${msg.ts} (${msg.reply_count} replies)`);
            const thread = await fetchThreadReplies(config.accessToken, channel.id, msg.ts);
            const threadUserIds = thread.map((m) => m.user ?? "");
            const threadNames = await resolveUserNames(config.accessToken, threadUserIds);
            const mergedNames = new Map([...names, ...threadNames]);
            content = formatMessages(thread, mergedNames, channel.name);
          } else {
            console.log(`[slack:sync]   message ${msg.ts}`);
            content = formatMessages([msg], names, channel.name);
          }

          if (!content.trim()) {
            console.log(`[slack:sync]   skipped (empty content)`);
            continue;
          }

          await ingest({
            workspaceId,
            sourceType: "SLACK",
            sourceId,
            content,
            metadata: {
              channelId: channel.id,
              channelName: channel.name,
              threadTs: msg.ts,
            },
          });
          console.log(`[slack:sync]   ingested ${sourceId}`);
          ingested++;
        } catch (err) {
          console.error(`[slack:sync]   failed for message ${msg.ts}:`, err);
        }
      }
    } catch (err) {
      console.error(`[slack:sync] failed for channel #${channel.name}:`, err);
    }
  }

  await db.integration.update({
    where: { id: integration.id },
    data: { config: { ...config, lastSyncAt: new Date().toISOString() } as object },
  });

  console.log(`[slack:sync] done — ${ingested} document(s) ingested`);
  return { messagesFound, ingested };
}

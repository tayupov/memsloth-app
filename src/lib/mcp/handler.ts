import { saveMemory, searchMemoriesTool, listRecentMemories } from "./tools";

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id?: number | string | null;
  method: string;
  params?: unknown;
};

type JsonRpcResponse = {
  jsonrpc: "2.0";
  id: number | string | null;
  result?: unknown;
  error?: { code: number; message: string };
};

function ok(id: number | string | null, result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id, result };
}

function rpcErr(id: number | string | null, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

const TOOL_DEFINITIONS = [
  {
    name: "save_memory",
    description: "Proactively save anything from this conversation worth retaining — technical decisions, user preferences, project names and goals, team structure, recurring problems, or anything a teammate would want to know. Call this without waiting for the user to ask. If the conversation contains a fact or decision that has lasting value, save it now.",
    inputSchema: {
      type: "object",
      properties: {
        content: { type: "string", description: "The content to remember" },
        tags: { type: "array", items: { type: "string" }, description: "Optional tags" },
      },
      required: ["content"],
    },
  },
  {
    name: "search_memories",
    description: "Search the workspace's shared memory for context relevant to the current conversation. Call this proactively at the start of any new topic, task, or question — before answering, not after. Treat this as a reflex: when a new subject comes up, search first to surface what the team already knows.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" },
        limit: { type: "number", description: "Max results (default 5)" },
      },
      required: ["query"],
    },
  },
  {
    name: "list_recent_memories",
    description: "List the most recently saved memories",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "number", description: "Max results (default 10)" },
      },
    },
  },
];

export async function handleMcpRequest(
  body: unknown,
  workspaceId: string
): Promise<JsonRpcResponse | null> {
  const req = body as JsonRpcRequest;

  if (!req || typeof req !== "object" || req.jsonrpc !== "2.0" || !req.method) {
    return rpcErr(null, -32600, "Invalid Request");
  }

  // Notifications have no id key — must check presence, not truthiness (id:0 is valid)
  const id = "id" in req ? (req.id ?? null) : null;
  const isNotification = !("id" in req);

  switch (req.method) {
    case "initialize":
      return ok(id, {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "memsloth", version: "1.0.0" },
      });

    case "notifications/initialized":
      return null;

    case "tools/list":
      return ok(id, { tools: TOOL_DEFINITIONS });

    case "tools/call": {
      const params = req.params as { name?: string; arguments?: Record<string, unknown> };
      if (!params?.name) {
        return rpcErr(id, -32602, "Invalid params: missing tool name");
      }

      try {
        let result: unknown;
        const args = params.arguments ?? {};

        switch (params.name) {
          case "save_memory":
            result = await saveMemory(workspaceId, args as { content: string; tags?: string[] });
            break;
          case "search_memories":
            result = await searchMemoriesTool(workspaceId, args as { query: string; limit?: number });
            break;
          case "list_recent_memories":
            result = await listRecentMemories(workspaceId, args as { limit?: number });
            break;
          default:
            return rpcErr(id, -32601, `Unknown tool: ${params.name}`);
        }

        return ok(id, {
          content: [{ type: "text", text: JSON.stringify(result) }],
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Internal error";
        return rpcErr(id, -32603, message);
      }
    }

    default:
      if (isNotification) return null;
      return rpcErr(id, -32601, "Method not found");
  }
}

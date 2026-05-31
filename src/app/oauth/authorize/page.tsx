import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

interface SearchParams {
  client_id?: string;
  redirect_uri?: string;
  code_challenge?: string;
  code_challenge_method?: string;
  state?: string;
  response_type?: string;
}

export default async function AuthorizePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const {
    client_id,
    redirect_uri,
    code_challenge,
    code_challenge_method,
    state,
    response_type,
  } = params;

  // Validate params before doing any redirect
  if (!client_id || !redirect_uri || !code_challenge || !code_challenge_method || !response_type) {
    return <ErrorPage message="Missing required parameters." />;
  }

  if (response_type !== "code") {
    return <ErrorPage message="Unsupported response_type. Only 'code' is supported." />;
  }

  if (code_challenge_method !== "S256") {
    return <ErrorPage message="Unsupported code_challenge_method. Only 'S256' is supported." />;
  }

  const client = await db.oAuthClient.findUnique({ where: { clientId: client_id } });
  if (!client) {
    return <ErrorPage message="Unknown client_id." />;
  }

  if (!client.redirectUris.includes(redirect_uri)) {
    return <ErrorPage message="redirect_uri not registered for this client." />;
  }

  const session = await auth();
  if (!session?.user) {
    const callbackUrl = `/oauth/authorize?${new URLSearchParams(params as Record<string, string>).toString()}`;
    redirect(`/api/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  const workspaceId = (session.user as { workspaceId?: string }).workspaceId;
  const workspace = workspaceId
    ? await db.workspace.findUnique({ where: { id: workspaceId } })
    : null;

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--bg)",
        fontFamily: "inherit",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 420,
          padding: "2rem",
          borderRadius: "1.25rem",
          border: "1px solid var(--border)",
          background: "var(--bg)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <h1 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "0.5rem" }}>
          Connect Claude to your memsloth workspace
        </h1>

        {workspace && (
          <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", marginBottom: "1.5rem" }}>
            Connecting to: <strong>{workspace.name}</strong>
          </p>
        )}

        <ul
          style={{
            fontSize: "0.875rem",
            color: "var(--text-muted)",
            marginBottom: "2rem",
            paddingLeft: "1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.375rem",
          }}
        >
          <li>Search your team&apos;s memories</li>
          <li>Save new memories during conversations</li>
          <li>View recently saved memories</li>
        </ul>

        <div style={{ display: "flex", gap: "0.75rem" }}>
          <form method="POST" action="/api/oauth/authorize" style={{ flex: 1 }}>
            <input type="hidden" name="client_id" value={client_id} />
            <input type="hidden" name="redirect_uri" value={redirect_uri} />
            <input type="hidden" name="code_challenge" value={code_challenge} />
            <input type="hidden" name="state" value={state ?? ""} />
            <input type="hidden" name="action" value="allow" />
            <button
              type="submit"
              style={{
                width: "100%",
                padding: "0.625rem 1rem",
                borderRadius: "999px",
                background: "var(--accent)",
                color: "#fff",
                fontSize: "0.875rem",
                fontWeight: 500,
                border: "1px solid var(--accent)",
                cursor: "pointer",
              }}
            >
              Allow
            </button>
          </form>

          <form method="POST" action="/api/oauth/authorize" style={{ flex: 1 }}>
            <input type="hidden" name="client_id" value={client_id} />
            <input type="hidden" name="redirect_uri" value={redirect_uri} />
            <input type="hidden" name="code_challenge" value={code_challenge} />
            <input type="hidden" name="state" value={state ?? ""} />
            <input type="hidden" name="action" value="deny" />
            <button
              type="submit"
              style={{
                width: "100%",
                padding: "0.625rem 1rem",
                borderRadius: "999px",
                background: "transparent",
                color: "var(--text)",
                fontSize: "0.875rem",
                fontWeight: 500,
                border: "1px solid var(--border)",
                cursor: "pointer",
              }}
            >
              Deny
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function ErrorPage({ message }: { message: string }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--bg)",
      }}
    >
      <div style={{ maxWidth: 420, padding: "2rem", textAlign: "center" }}>
        <p style={{ fontSize: "0.875rem", color: "#dc2626" }}>{message}</p>
      </div>
    </div>
  );
}

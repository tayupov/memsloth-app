import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";
import IntegrationsClient from "@/components/IntegrationsClient";

const MCP_URL = `${process.env.APP_URL}/api/mcp`;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export default async function IntegrationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  const callerMembership = await getWorkspaceMembership(session.user.id);
  if (!callerMembership) redirect("/");

  const { workspaceId, role } = callerMembership;

  if (role === "MEMBER") {
    return (
      <main className="p-4 md:p-8">
        <div className="max-w-2xl">
          <h1 className="text-xl font-semibold mb-8">Integrations</h1>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            Only admins and owners can manage integrations.
          </p>
        </div>
      </main>
    );
  }

  const thirtyDaysAgo = new Date(Date.now() - THIRTY_DAYS_MS);

  const [memberships, driveIntegration, slackIntegration, notionIntegration] =
    await Promise.all([
    db.workspaceMembership.findMany({
      where: { workspaceId, status: "ACTIVE" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            oauthTokens: {
              where: { createdAt: { gt: thirtyDaysAgo } },
              select: { id: true },
              take: 1,
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.integration.findUnique({
      where: { workspaceId_type: { workspaceId, type: "GOOGLE_DRIVE" } },
      select: { id: true, config: true },
    }),
    db.integration.findUnique({
      where: { workspaceId_type: { workspaceId, type: "SLACK" } },
      select: { id: true, config: true },
    }),
    db.integration.findUnique({
      where: { workspaceId_type: { workspaceId, type: "NOTION" } },
      select: { id: true, config: true },
    }),
  ]);

  const memberConnections = memberships.map((m) => ({
    userId: m.userId,
    name: m.user.name,
    email: m.user.email ?? "",
    connected: m.user.oauthTokens.length > 0,
  }));

  const driveConfig = driveIntegration?.config as {
    folders?: Array<{ id: string; name: string }>;
    lastSyncAt?: string;
  } | null;

  const slackConfig = slackIntegration?.config as {
    teamName?: string;
    channels?: Array<{ id: string; name: string }>;
    lastSyncAt?: string;
  } | null;

  const notionConfig = notionIntegration?.config as {
    notionWorkspaceName?: string;
    lastSyncAt?: string;
  } | null;

  const driveFolders = driveConfig?.folders ?? [];

  return (
    <main className="p-4 md:p-8">
      <div className="max-w-2xl">
        <h1 className="text-xl font-semibold mb-8">Integrations</h1>
        <IntegrationsClient
          memberConnections={memberConnections}
          mcpUrl={MCP_URL}
          driveConnected={!!driveIntegration}
          driveFolders={driveFolders}
          driveLastSyncAt={driveConfig?.lastSyncAt ?? null}
          slackConnected={!!slackIntegration}
          slackTeamName={slackConfig?.teamName ?? null}
          slackChannels={slackConfig?.channels ?? []}
          slackLastSyncAt={slackConfig?.lastSyncAt ?? null}
          notionConnected={!!notionIntegration}
          notionWorkspaceName={notionConfig?.notionWorkspaceName ?? null}
          notionLastSyncAt={notionConfig?.lastSyncAt ?? null}
        />
      </div>
    </main>
  );
}

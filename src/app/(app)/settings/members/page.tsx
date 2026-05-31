import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";
import MembersClient from "@/components/MembersClient";

export default async function MembersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  const callerMembership = await getWorkspaceMembership(session.user.id);
  if (!callerMembership) redirect("/");

  const { workspaceId, role } = callerMembership;

  if (role === "MEMBER") {
    return (
      <main className="p-4 md:p-8">
        <div className="max-w-2xl">
          <Breadcrumb />
          <p className="text-sm mt-6" style={{ color: "var(--text-muted)" }}>
            Only admins and owners can manage members.
          </p>
        </div>
      </main>
    );
  }

  const [memberships, pendingInvites, workspace] = await Promise.all([
    db.workspaceMembership.findMany({
      where: { workspaceId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.workspaceInvite.findMany({
      where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    }),
    db.workspace.findUnique({ where: { id: workspaceId }, select: { plan: true } }),
  ]);

  const members = memberships.map((m) => ({
    id: m.id,
    userId: m.userId,
    name: m.user.name,
    email: m.user.email ?? "",
    role: m.role,
    status: m.status,
  }));

  const invites = pendingInvites.map((i) => ({
    token: i.token,
    email: i.email,
    expiresAt: i.expiresAt.toISOString(),
  }));

  return (
    <main className="p-4 md:p-8">
      <div className="max-w-2xl">
        <Breadcrumb />
        <div className="mt-8">
          <MembersClient
            initialMembers={members}
            initialInvites={invites}
            currentUserId={session.user.id}
            currentRole={role}
            workspacePlan={workspace?.plan ?? "FREE"}
          />
        </div>
      </div>
    </main>
  );
}

function Breadcrumb() {
  return (
    <nav className="flex items-center gap-1.5 text-sm">
      <Link href="/settings" style={{ color: "var(--text-muted)" }}>
        Settings
      </Link>
      <span style={{ color: "var(--text-muted)" }}>/</span>
      <span className="font-medium">Members</span>
    </nav>
  );
}

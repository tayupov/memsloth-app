import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";

const JOIN_ERRORS: Record<string, string> = {
  invalid_token: "Invite not found.",
  already_used: "This invite has already been used.",
  expired: "This invite has expired.",
  email_mismatch: "This invite was sent to a different email address.",
  invalid_name: "Workspace name cannot be empty.",
};

interface Props {
  searchParams: Promise<{ error?: string; token?: string }>;
}

export default async function OnboardingPage({ searchParams }: Props) {
  const [session, { error, token }] = await Promise.all([auth(), searchParams]);

  if (!session) redirect("/");
  const existingMembership = await getWorkspaceMembership(session.user.id);
  if (existingMembership) redirect("/");

  // Auto-join when invite token is present in the URL
  if (token) {
    if (!session.user.email) redirect("/onboarding?error=invalid_token");

    const invite = await db.workspaceInvite.findUnique({ where: { token } });
    if (!invite) redirect("/onboarding?error=invalid_token");
    if (invite.acceptedAt) redirect("/onboarding?error=already_used");
    if (invite.expiresAt < new Date()) redirect("/onboarding?error=expired");
    if (invite.email !== session.user.email) redirect("/onboarding?error=email_mismatch");

    await db.$transaction([
      db.workspaceMembership.create({
        data: {
          userId: session.user.id,
          workspaceId: invite.workspaceId,
          role: "MEMBER",
          status: "ACTIVE",
          invitedById: invite.invitedById,
          invitedAt: invite.createdAt,
          joinedAt: new Date(),
        },
      }),
      db.workspaceInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      }),
    ]);

    redirect("/");
  }

  async function createWorkspace(data: FormData) {
    "use server";
    const s = await auth();
    if (!s?.user?.id) redirect("/");

    const existing = await getWorkspaceMembership(s.user.id);
    if (existing) redirect("/");

    const name = (data.get("name") as string)?.trim();
    if (!name) redirect("/onboarding?error=invalid_name");

    await db.workspace.create({
      data: {
        name,
        memberships: {
          create: {
            userId: s.user.id,
            role: "OWNER",
            status: "ACTIVE",
            joinedAt: new Date(),
          },
        },
      },
    });

    redirect("/");
  }

  const errorMessage = error ? (JOIN_ERRORS[error] ?? "Something went wrong.") : null;

  return (
    <div className="flex h-screen items-center justify-center">
      <div className="w-full max-w-sm px-4">
        <div className="text-center mb-8">
          <span className="font-semibold tracking-tight text-lg">memsloth</span>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            Set up your workspace to get started
          </p>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-medium mb-3">Create a workspace</h2>
          <form action={createWorkspace} className="flex flex-col gap-3">
            <input
              name="name"
              placeholder="Workspace name"
              required
              autoFocus
              className="text-sm px-3 py-2 rounded-lg border outline-none transition-colors"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            />
            <button type="submit" className="btn btn-primary">
              Create
            </button>
          </form>
          {errorMessage && (
            <p className="text-xs mt-3" style={{ color: "#dc2626" }}>
              {errorMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

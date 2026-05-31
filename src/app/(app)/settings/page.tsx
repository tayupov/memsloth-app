import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership) redirect("/onboarding");

  const { workspaceId } = membership;

  const workspace = await db.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      memberships: {
        include: { user: { select: { id: true, name: true, email: true, image: true } } },
      },
    },
  });

  if (!workspace) redirect("/");

  async function updateName(data: FormData) {
    "use server";
    const name = (data.get("name") as string)?.trim();
    if (!name || !workspaceId) return;
    await db.workspace.update({ where: { id: workspaceId }, data: { name } });
    redirect("/settings");
  }

  return (
    <main className="p-4 md:p-8">
      <div className="max-w-lg">
        <h1 className="text-xl font-semibold mb-8">Settings</h1>

        {/* workspace name */}
        <section className="mb-10">
          <h2 className="text-sm font-medium mb-3">Workspace</h2>
          <form action={updateName} className="flex gap-2">
            <input
              name="name"
              defaultValue={workspace.name}
              className="flex-1 text-sm px-3 py-2 rounded-lg border outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
              required
            />
            <button
              type="submit"
              className="text-sm px-4 py-2 rounded-lg border transition-colors"
              style={{ borderColor: "var(--border)", color: "var(--text)" }}
            >
              Save
            </button>
          </form>
          <p className="text-xs mt-2" style={{ color: "var(--text-muted)" }}>
            plan: {workspace.plan.toLowerCase()}
          </p>
        </section>

        {/* members */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium">
              Members
              <span className="ml-2 text-xs font-normal" style={{ color: "var(--text-muted)" }}>
                {workspace.memberships.length}
              </span>
            </h2>
            <Link
              href="/settings/members"
              className="text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              Manage →
            </Link>
          </div>
          <div
            className="card divide-y divide-[var(--border)]"
          >
            {workspace.memberships.slice(0, 3).map(({ user: m }) => (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium shrink-0"
                  style={{ background: "var(--bg-subtle)", color: "var(--text-muted)" }}
                >
                  {(m.name ?? m.email ?? "?")[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  {m.name && (
                    <p className="text-sm truncate">{m.name}</p>
                  )}
                  <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                    {m.email}
                  </p>
                </div>
              </div>
            ))}
            {workspace.memberships.length > 3 && (
              <div className="px-4 py-3">
                <Link
                  href="/settings/members"
                  className="text-xs"
                  style={{ color: "var(--text-muted)" }}
                >
                  + {workspace.memberships.length - 3} more
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

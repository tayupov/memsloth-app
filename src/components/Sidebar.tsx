import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership, getAllWorkspaceMemberships } from "@/lib/workspace";
import NavLink from "./NavLink";
import UserMenu from "./UserMenu";

const DB_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
    <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
  </svg>
);

const BASE_LINKS = [
  {
    href: "/insights",
    label: "Insights",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18h6M10 22h4M12 2a7 7 0 0 1 7 7c0 2.6-1.4 4.9-3.5 6.2V17a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-1.8A7 7 0 0 1 5 9a7 7 0 0 1 7-7z" />
      </svg>
    ),
  },
  {
    href: "/agents",
    label: "Agents",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
      </svg>
    ),
  },
  {
    href: "/integrations",
    label: "Integrations",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </svg>
    ),
  },
];

export default async function Sidebar() {
  const session = await auth();
  const email = session?.user?.email;
  const name = session?.user?.name ?? null;
  const image = session?.user?.image ?? null;

  const [membership, allMemberships] = await Promise.all([
    session?.user?.id ? getWorkspaceMembership(session.user.id) : null,
    session?.user?.id ? getAllWorkspaceMemberships(session.user.id) : [],
  ]);
  const workspaceName = membership?.workspace.name ?? null;
  const plan = membership?.workspace.plan ?? "FREE";
  const workspaceId = membership?.workspaceId ?? null;
  const workspaces = allMemberships.map((m) => ({ id: m.workspaceId, name: m.workspace.name }));

  const memoryCount = workspaceId
    ? await db.memory.count({ where: { workspaceId } })
    : 0;

  const links = [
    { href: "/memories", label: "Memory", icon: DB_ICON, badge: memoryCount },
    ...BASE_LINKS,
  ];

  return (
    <aside
      className="hidden md:flex w-56 h-screen flex-col shrink-0"
      style={{
        background: "var(--bg-subtle)",
        borderRight: "1px solid var(--border)",
        boxShadow: "2px 0 8px rgba(0,0,0,0.04)",
      }}
    >
      {/* brand */}
      <div className="px-4 pt-6 pb-4 border-b" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" width="16" height="16">
            <rect x="0" y="0" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
            <rect x="10.5" y="0" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
            <rect x="0" y="10.5" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
            <rect x="10.5" y="10.5" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
          </svg>
          <span className="font-semibold tracking-tight">memsloth</span>
        </div>
        {workspaceName && (
          <p className="text-xs mt-1 truncate" style={{ color: "var(--text-muted)" }}>
            {workspaceName}
          </p>
        )}
      </div>

      {/* nav */}
      <nav className="flex flex-col gap-0.5 px-2 py-3">
        {links.map((l) => (
          <NavLink key={l.href} href={l.href} label={l.label} icon={l.icon} badge={"badge" in l ? l.badge : undefined} />
        ))}
      </nav>

      {/* spacer */}
      <div className="flex-1" />

      {/* user */}
      <UserMenu email={email ?? "—"} name={name} image={image} plan={plan} workspaces={workspaces} currentWorkspaceId={workspaceId} />
    </aside>
  );
}

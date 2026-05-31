"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { signOut } from "next-auth/react";
import Avatar from "./Avatar";

const BASE_LINKS = [
  {
    href: "/insights",
    label: "Insights",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18h6M10 22h4M12 2a7 7 0 0 1 7 7c0 2.6-1.4 4.9-3.5 6.2V17a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-1.8A7 7 0 0 1 5 9a7 7 0 0 1 7-7z" />
      </svg>
    ),
  },
  {
    href: "/agents",
    label: "Agents",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
      </svg>
    ),
  },
  {
    href: "/integrations",
    label: "Integrations",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </svg>
    ),
  },
  {
    href: "/settings",
    label: "Settings",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

interface Props {
  workspaceName: string | null;
  email: string;
  name: string | null;
  image: string | null;
  plan: "FREE" | "TEAM";
  memoryCount: number;
}

export default function MobileNav({ workspaceName, email, name, image, plan, memoryCount }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const links = [
    {
      href: "/memories",
      label: "Memory",
      badge: memoryCount,
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
          <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
        </svg>
      ),
    },
    ...BASE_LINKS,
  ];

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  }

  return (
    <>
      {/* Top header bar */}
      <header
        className="md:hidden flex items-center justify-between px-4 h-14 border-b shrink-0"
        style={{ borderColor: "var(--border)", background: "var(--bg-subtle)" }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" width="16" height="16" className="shrink-0">
            <rect x="0" y="0" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
            <rect x="10.5" y="0" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
            <rect x="0" y="10.5" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
            <rect x="10.5" y="10.5" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
          </svg>
          <span className="font-semibold tracking-tight text-sm">memsloth</span>
          {workspaceName && (
            <span className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
              {workspaceName}
            </span>
          )}
        </div>
        <button
          onClick={() => setOpen(true)}
          className="p-1.5 rounded-md -mr-1"
          aria-label="Open menu"
          style={{ color: "var(--text)" }}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path
              d="M3 5h14M3 10h14M3 15h14"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>

      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Drawer */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col md:hidden transition-transform duration-200 ease-in-out ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{
          background: "var(--bg-subtle)",
          borderRight: "1px solid var(--border)",
        }}
      >
        {/* Drawer header */}
        <div
          className="flex items-center justify-between px-4 py-4 border-b shrink-0"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" width="16" height="16" className="shrink-0">
              <rect x="0" y="0" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
              <rect x="10.5" y="0" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
              <rect x="0" y="10.5" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
              <rect x="10.5" y="10.5" width="7.5" height="7.5" rx="1" fill="#2563eb"/>
            </svg>
            <span className="font-semibold tracking-tight">memsloth</span>
            {workspaceName && (
              <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-muted)" }}>
                {workspaceName}
              </p>
            )}
          </div>
          <button
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-md -mr-1"
            aria-label="Close menu"
            style={{ color: "var(--text-muted)" }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path
                d="M4 4l10 10M14 4L4 14"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* Nav links */}
        <nav className="flex flex-col gap-0.5 px-2 py-3">
          {links.map((l) => {
            const active = isActive(l.href);
            const badge = "badge" in l ? l.badge : undefined;
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 text-sm px-3 py-2.5 rounded-md transition-colors"
                style={{
                  color: active ? "var(--accent)" : "var(--text)",
                  background: active ? "rgba(91,71,224,0.07)" : undefined,
                  fontWeight: active ? 500 : undefined,
                }}
              >
                <span className="flex shrink-0" style={{ opacity: active ? 1 : 0.5 }}>
                  {l.icon}
                </span>
                {l.label}
                {badge != null && badge > 0 && (
                  <span
                    className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
                    style={{ background: "rgba(91,71,224,0.08)", color: "var(--accent)" }}
                  >
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex-1" />

        {/* User section */}
        <div className="border-t px-4 py-3 flex items-center gap-2.5" style={{ borderColor: "var(--border)" }}>
          <Avatar name={name} image={image} size={28} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-medium truncate leading-tight" style={{ color: "var(--text)" }}>
                {name ?? email}
              </p>
              {name && (
                <span
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0"
                  style={
                    plan === "TEAM"
                      ? { background: "rgba(91,71,224,0.12)", color: "var(--accent)" }
                      : { background: "var(--bg-subtle)", color: "var(--text-muted)" }
                  }
                >
                  {plan === "TEAM" ? "Team" : "Free"}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            aria-label="Sign out"
            className="p-1.5 -mr-1 rounded-md shrink-0"
            style={{ color: "var(--text-muted)" }}
          >
            <svg width="16" height="16" viewBox="0 0 13 13" fill="none">
              <path d="M5 2H2.5A.5.5 0 0 0 2 2.5v8a.5.5 0 0 0 .5.5H5M9 9.5l3-3-3-3M12 6.5H5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </>
  );
}

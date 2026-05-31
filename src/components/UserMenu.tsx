"use client";

import { useState, useRef, useEffect } from "react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import Avatar from "./Avatar";

interface Props {
  email: string;
  name: string | null;
  image: string | null;
  plan: "FREE" | "TEAM";
  workspaces: { id: string; name: string }[];
  currentWorkspaceId: string | null;
}

function formatName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export default function UserMenu({ email, name, image, plan, workspaces, currentWorkspaceId }: Props) {
  const [open, setOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={ref} className="relative p-2">
      {open && (
        <div
          className="absolute bottom-full left-2 right-2 mb-1 rounded-xl border overflow-hidden shadow-lg py-1"
          style={{ borderColor: "var(--border)", background: "var(--bg)" }}
        >
          {workspaces.length > 1 && (
            <>
              <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)", opacity: 0.6 }}>
                Workspaces
              </div>
              {workspaces.map((ws) => {
                const isCurrent = ws.id === currentWorkspaceId;
                return (
                  <button
                    key={ws.id}
                    disabled={isCurrent || isSwitching}
                    onClick={async () => {
                      setOpen(false);
                      setIsSwitching(true);
                      await fetch("/api/workspace/switch", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ workspaceId: ws.id }),
                      });
                      window.location.reload();
                    }}
                    className="w-full text-left text-xs px-3 py-2 transition-colors hover:bg-[var(--bg-subtle)] flex items-center gap-2 disabled:cursor-default"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" style={{ opacity: isCurrent ? 1 : 0 }}>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span style={{ color: isCurrent ? "var(--text)" : undefined }}>{ws.name}</span>
                  </button>
                );
              })}
              <div className="mx-3 my-1 border-t" style={{ borderColor: "var(--border)" }} />
            </>
          )}
          <Link
            href="/settings"
            onClick={() => setOpen(false)}
            className="w-full text-left text-xs px-3 py-2 transition-colors hover:bg-[var(--bg-subtle)] flex items-center gap-2"
            style={{ color: "var(--text-muted)" }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            Settings
          </Link>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="w-full text-left text-xs px-3 py-2 transition-colors hover:bg-[var(--bg-subtle)] flex items-center gap-2"
            style={{ color: "var(--text-muted)" }}
          >
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none" className="shrink-0">
              <path d="M5 2H2.5A.5.5 0 0 0 2 2.5v8a.5.5 0 0 0 .5.5H5M9 9.5l3-3-3-3M12 6.5H5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Sign out
          </button>
        </div>
      )}

      {/* trigger */}
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 transition-colors hover:bg-[rgba(0,0,0,0.04)]"
        style={{ color: "var(--text-muted)" }}
      >
        <Avatar name={name} image={image} size={28} />
        <div className="min-w-0 flex-1 text-left">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-medium truncate leading-tight" style={{ color: "var(--text)" }}>
              {name ? formatName(name) : email}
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
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          className="shrink-0"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 150ms" }}
        >
          <path d="M2 4.5L6 8.5L10 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

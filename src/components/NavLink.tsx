"use client";

import type React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavLink({ href, label, icon, badge }: { href: string; label: string; icon?: React.ReactNode; badge?: number }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(href + "/");

  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 text-sm px-3 py-2 rounded-md transition-colors hover:bg-[rgba(91,71,224,0.06)]"
      style={{
        color: active ? "var(--accent)" : "var(--text)",
        background: active ? "rgba(91,71,224,0.07)" : undefined,
        fontWeight: active ? 500 : undefined,
      }}
    >
      {icon && (
        <span className="flex shrink-0" style={{ opacity: active ? 1 : 0.5 }}>
          {icon}
        </span>
      )}
      {label}
      {badge != null && badge > 0 && (
        <span
          className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
          style={
            active
              ? { background: "rgba(91,71,224,0.15)", color: "var(--accent)" }
              : { background: "rgba(91,71,224,0.08)", color: "var(--accent)" }
          }
        >
          {badge}
        </span>
      )}
    </Link>
  );
}

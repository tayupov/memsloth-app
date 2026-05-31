"use client";

import { useState, useEffect } from "react";

export interface Memory {
  id: string;
  content: string;
  tags: string[];
  createdAt: string;
  sourceType: string | null;
  sourceId: string | null;
  sourceContent: string | null;
  sourceMetadata: Record<string, string> | null;
}

export const SOURCE_STYLES: Record<string, { color: string; bg: string; label: string }> = {
  SLACK:        { color: "#7c3aed", bg: "#f5f3ff", label: "Slack" },
  MCP_CLAUDE:   { color: "#d97706", bg: "#fffbeb", label: "Claude" },
  GOOGLE_DRIVE: { color: "#0d9488", bg: "#f0fdfa", label: "Google Drive" },
  NOTION:       { color: "#4f46e5", bg: "#eef2ff", label: "Notion" },
};

export function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function isNew(dateStr: string) {
  return Date.now() - new Date(dateStr).getTime() < 86_400_000;
}

export function sourceTitle(memory: Memory): string | null {
  const m = memory.sourceMetadata;
  if (!m) return null;
  if (m.fileName) return m.fileName;
  if (m.channelName) return `#${m.channelName}`;
  if (m.title) return m.title;
  return null;
}

export function sourceUrl(memory: Memory): string | null {
  const { sourceType, sourceId, sourceMetadata: m } = memory;
  if (!sourceId) return null;
  if (sourceType === "GOOGLE_DRIVE") return `https://drive.google.com/file/d/${sourceId}`;
  if (sourceType === "NOTION") return `https://notion.so/${sourceId.replace(/-/g, "")}`;
  if (sourceType === "SLACK" && m?.channelId && m?.threadTs)
    return `https://slack.com/archives/${m.channelId}/p${m.threadTs.replace(".", "")}`;
  return null;
}

export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    setIsMobile(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return isMobile;
}

export function MemoryCardSkeleton() {
  return (
    <div
      className="relative rounded-xl overflow-hidden"
      style={{
        background: "var(--surface, white)",
        border: "1px solid var(--border)",
        padding: "12px 14px 12px 18px",
        boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
      }}
    >
      <div className="absolute left-0 top-0 bottom-0 w-[3px]" style={{ background: "var(--border)" }} />
      <div className="flex items-center gap-2 mb-3">
        <div className="h-4 w-12 rounded" style={{ background: "var(--bg-subtle)" }} />
        <div className="ml-auto h-3 w-10 rounded" style={{ background: "var(--bg-subtle)" }} />
      </div>
      <div className="h-3.5 w-full rounded mb-1.5" style={{ background: "var(--bg-subtle)" }} />
      <div className="h-3.5 w-4/5 rounded" style={{ background: "var(--bg-subtle)" }} />
    </div>
  );
}

export function MemoryCard({
  memory,
  selected,
  onClick,
}: {
  memory: Memory;
  selected: boolean;
  onClick: () => void;
}) {
  const style = memory.sourceType ? SOURCE_STYLES[memory.sourceType] : null;
  const accentColor = style?.color ?? "#94a3b8";
  const badgeBg = style?.bg ?? "var(--bg-subtle)";
  const label = style?.label ?? memory.sourceType ?? "Unknown";
  const fresh = isNew(memory.createdAt);

  return (
    <button
      onClick={onClick}
      className="rounded-xl text-left w-full transition-all"
      style={{
        background: selected ? "var(--bg-subtle)" : "var(--surface, white)",
        border: selected ? `1.5px solid ${accentColor}` : "1px solid var(--border)",
        padding: "12px 14px",
        boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
      }}
      onMouseEnter={(e) => {
        if (!selected) (e.currentTarget as HTMLElement).style.background = "var(--bg-subtle)";
      }}
      onMouseLeave={(e) => {
        if (!selected) (e.currentTarget as HTMLElement).style.background = "var(--surface, white)";
      }}
    >
      <div className="flex items-center gap-2 mb-2.5">
        <span
          className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide shrink-0"
          style={{ color: accentColor, background: badgeBg }}
        >
          {label}
        </span>
        <div className="ml-auto flex items-center gap-2 shrink-0">
          {fresh && (
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
              style={{ color: "var(--accent)", border: "1px solid var(--accent-dim, rgba(91,71,224,0.3))" }}
            >
              New
            </span>
          )}
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
            {formatRelativeTime(memory.createdAt)}
          </span>
        </div>
      </div>

      <p
        className="text-sm leading-relaxed"
        style={{
          color: "var(--text-muted)",
          display: "-webkit-box",
          WebkitLineClamp: 3,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {memory.content}
      </p>

      {memory.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2.5">
          {memory.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="text-[10px] px-1.5 py-0.5 rounded"
              style={{ background: "var(--bg-subtle)", color: "var(--text-muted)" }}
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}

export function DetailPanel({
  memory,
  onClose,
  mobile = false,
}: {
  memory: Memory;
  onClose: () => void;
  mobile?: boolean;
}) {
  const style = memory.sourceType ? SOURCE_STYLES[memory.sourceType] : null;
  const accentColor = style?.color ?? "#94a3b8";
  const badgeBg = style?.bg ?? "var(--bg-subtle)";
  const label = style?.label ?? memory.sourceType ?? "Unknown";
  const fresh = isNew(memory.createdAt);

  const fullDate = new Date(memory.createdAt).toLocaleString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <aside
      className="flex flex-col shrink-0 overflow-y-auto"
      style={
        mobile
          ? { maxHeight: "80vh", background: "var(--surface, white)" }
          : { width: 480, background: "var(--surface, white)", boxShadow: "-4px 0 16px rgba(0,0,0,0.06)" }
      }
    >
      {mobile && (
        <div className="flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full" style={{ background: "var(--border)" }} />
        </div>
      )}
      <div
        className="flex items-center justify-between px-5 py-4 shrink-0"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <div className="flex items-center gap-2">
          <span
            className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide"
            style={{ color: accentColor, background: badgeBg }}
          >
            {label}
          </span>
          {fresh && (
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
              style={{ color: "var(--accent)", border: "1px solid var(--accent-dim, rgba(91,71,224,0.3))" }}
            >
              New
            </span>
          )}
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-md -mr-1"
          aria-label="Close detail panel"
          style={{ color: "var(--text-muted)" }}
        >
          <svg width="14" height="14" viewBox="0 0 18 18" fill="none">
            <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="flex-1 px-5 py-5 flex flex-col gap-5">
        <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>
          {memory.content}
        </p>

        <div style={{ height: 1, background: "var(--border)" }} />

        <div className="flex flex-col gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: "var(--text-muted)" }}>
              Saved
            </p>
            <p className="text-xs" style={{ color: "var(--text)" }}>{fullDate}</p>
          </div>

          {memory.tags.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>
                Tags
              </p>
              <div className="flex flex-wrap gap-1.5">
                {memory.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2 py-0.5 rounded-full"
                    style={{ background: "var(--bg-subtle, white)", color: "var(--text-muted)", border: "1px solid var(--border)" }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {memory.sourceContent && (
          <>
            <div style={{ height: 1, background: "var(--border)" }} />
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Source
                </p>
                {sourceTitle(memory) && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded truncate" style={{ background: "var(--bg-subtle)", color: "var(--text-muted)" }}>
                    {sourceTitle(memory)}
                  </span>
                )}
                {sourceUrl(memory) && (
                  <a
                    href={sourceUrl(memory)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto text-[10px] font-medium flex items-center gap-1 shrink-0"
                    style={{ color: "var(--accent)" }}
                  >
                    Open
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 2H2a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V7M7 1h4m0 0v4m0-4L5 7" />
                    </svg>
                  </a>
                )}
              </div>
              <div
                className="rounded-lg p-3 overflow-y-auto text-xs leading-relaxed whitespace-pre-wrap"
                style={{
                  background: "var(--bg-subtle)",
                  color: "var(--text-muted)",
                  border: "1px solid var(--border)",
                  maxHeight: 280,
                  fontFamily: "inherit",
                }}
              >
                {memory.sourceContent}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

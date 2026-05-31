"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Memory,
  SOURCE_STYLES,
  MemoryCard,
  DetailPanel,
  useIsMobile,
} from "@/components/MemoryListUI";

interface ApiResponse {
  memories: Memory[];
  total: number;
  page: number;
  pageSize: number;
}

const ALL_SOURCES = ["SLACK", "MCP_CLAUDE", "GOOGLE_DRIVE", "NOTION"];

export default function MemoriesPage() {
  const isMobile = useIsMobile();
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("");
  const [page, setPage] = useState(1);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queryRef = useRef(query);
  queryRef.current = query;

  const fetchMemories = useCallback(async (q: string, src: string, pg: number, append: boolean) => {
    const params = new URLSearchParams({ page: String(pg) });
    if (q) params.set("q", q);
    if (src) params.set("source", src);

    const res = await fetch(`/api/memories?${params}`);
    if (!res.ok) return;
    const data: ApiResponse = await res.json();

    if (append) {
      setMemories((prev) => [...prev, ...data.memories]);
    } else {
      setMemories(data.memories);
      setSelectedMemory(null);
    }
    setTotal(data.total);
  }, []);

  useEffect(() => {
    setLoading(true);
    setPage(1);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      await fetchMemories(queryRef.current, source, 1, false);
      setLoading(false);
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, source, fetchMemories]);

  async function loadMore() {
    const nextPage = page + 1;
    setLoadingMore(true);
    await fetchMemories(query, source, nextPage, true);
    setPage(nextPage);
    setLoadingMore(false);
  }

  const hasMore = memories.length < total;

  return (
    <div className="flex h-full">
      {/* List column */}
      <div className="flex-1 min-w-0 overflow-y-auto p-4 md:p-8">
        <h1 className="text-xl font-semibold mb-6">Memory</h1>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          {/* Search */}
          <div
            className="flex items-center gap-2 flex-1 rounded-lg px-3 py-2"
            style={{ background: "var(--surface, white)", border: "1px solid var(--border)" }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ color: "var(--text-muted)", flexShrink: 0 }}>
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search memories…"
              className="flex-1 bg-transparent text-sm outline-none min-w-0"
              style={{ color: "var(--text)" }}
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="shrink-0"
                style={{ color: "var(--text-muted)" }}
                aria-label="Clear search"
              >
                <svg width="12" height="12" viewBox="0 0 18 18" fill="none">
                  <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>

          {/* Source filter chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setSource("")}
              className="text-xs font-medium px-3 py-1.5 rounded-full transition-colors"
              style={
                source === ""
                  ? { background: "var(--text)", color: "white" }
                  : { background: "var(--bg-subtle)", color: "var(--text-muted)", border: "1px solid var(--border)" }
              }
            >
              All
            </button>
            {ALL_SOURCES.map((s) => {
              const st = SOURCE_STYLES[s];
              const active = source === s;
              return (
                <button
                  key={s}
                  onClick={() => setSource(active ? "" : s)}
                  className="text-xs font-medium px-3 py-1.5 rounded-full transition-colors"
                  style={
                    active
                      ? { background: st.color, color: "white" }
                      : { background: "var(--bg-subtle)", color: "var(--text-muted)", border: "1px solid var(--border)" }
                  }
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Memory list */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div
              className="w-8 h-8 rounded-full border-[3px] border-t-transparent animate-spin"
              style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
            />
          </div>
        ) : memories.length === 0 ? (
          <div
            className="rounded-xl flex flex-col items-center justify-center py-16 text-center"
            style={{ border: "1px dashed var(--border)" }}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="mb-4" style={{ color: "var(--text-muted)" }}>
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
              <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
            </svg>
            <p className="text-sm font-medium mb-1" style={{ color: "var(--text)" }}>
              {query || source ? "No memories match your filters" : "No memories yet"}
            </p>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              {query || source
                ? "Try adjusting your search or clearing the filters."
                : "Connect an integration to start capturing your team's knowledge."}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              {memories.map((m) => (
                <MemoryCard
                  key={m.id}
                  memory={m}
                  selected={selectedMemory?.id === m.id}
                  onClick={() => setSelectedMemory(selectedMemory?.id === m.id ? null : m)}
                />
              ))}
            </div>

            {hasMore && (
              <div className="mt-6 flex justify-center">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="text-sm px-4 py-2 rounded-lg transition-colors"
                  style={{
                    border: "1px solid var(--border)",
                    color: "var(--text)",
                    background: loadingMore ? "var(--bg-subtle)" : undefined,
                    opacity: loadingMore ? 0.6 : 1,
                  }}
                >
                  {loadingMore ? "Loading…" : `Load more · ${total - memories.length} remaining`}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail panel — desktop */}
      {selectedMemory && !isMobile && (
        <DetailPanel memory={selectedMemory} onClose={() => setSelectedMemory(null)} />
      )}

      {/* Detail panel — mobile bottom sheet */}
      {selectedMemory && isMobile && (
        <>
          <div
            className="fixed inset-0 z-40"
            style={{ background: "rgba(0,0,0,0.4)" }}
            onClick={() => setSelectedMemory(null)}
          />
          <div
            className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl overflow-hidden"
            style={{ animation: "slideUp 0.25s cubic-bezier(0.32,0.72,0,1)" }}
          >
            <style>{`@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
            <DetailPanel memory={selectedMemory} onClose={() => setSelectedMemory(null)} mobile />
          </div>
        </>
      )}
    </div>
  );
}

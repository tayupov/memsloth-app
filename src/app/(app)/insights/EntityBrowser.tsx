"use client";

import { useState, useEffect } from "react";
import { TYPE_COLORS, TYPE_LABELS, TYPE_ORDER } from "./entityColors";

type Entity = { id: string; name: string; type: string; memoryCount: number };

type Props = {
  activeType: string | null;
  setActiveType: (type: string | null) => void;
};

const TYPE_FILTERS = ["All", ...TYPE_ORDER] as const;

export default function EntityBrowser({ activeType, setActiveType }: Props) {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const COLLAPSED_LIMIT = 4;

  useEffect(() => {
    fetch("/api/memories/entities")
      .then((r) => r.json())
      .then((data) => {
        const all: Entity[] = [];
        for (const [type, items] of Object.entries(data)) {
          for (const item of items as Array<{ id: string; name: string; memoryCount: number }>) {
            all.push({ ...item, type });
          }
        }
        setEntities(all.sort((a, b) => b.memoryCount - a.memoryCount));
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = activeType ? entities.filter((e) => e.type === activeType) : entities;
  const maxCount = filtered.length > 0 ? Math.max(...filtered.map((e) => e.memoryCount)) : 1;

  const grouped: Partial<Record<string, Entity[]>> = {};
  for (const entity of filtered) {
    if (!grouped[entity.type]) grouped[entity.type] = [];
    grouped[entity.type]!.push(entity);
  }

  return (
    <section>
      <div className="flex flex-wrap gap-1.5 mb-4">
        {TYPE_FILTERS.map((t) => {
          const isAll = t === "All";
          const isActive = isAll ? !activeType : activeType === t;
          const colors = !isAll ? TYPE_COLORS[t] : null;
          return (
            <button
              key={t}
              onClick={() => setActiveType(isAll ? null : activeType === t ? null : t)}
              className="text-xs px-3 py-1 rounded-full border transition-colors"
              style={{
                background: isActive ? (colors?.light ?? "var(--accent-dim)") : "transparent",
                borderColor: isActive ? (colors?.fill ?? "var(--accent)") : "var(--border)",
                color: isActive ? (colors?.dark ?? "var(--accent)") : "var(--text-muted)",
                fontWeight: isActive ? 500 : 400,
              }}
            >
              {isAll ? "All" : TYPE_LABELS[t]}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div
            className="w-8 h-8 rounded-full border-[3px] border-t-transparent animate-spin"
            style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
          />
        </div>
      ) : entities.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Nothing here yet — people, projects, and companies appear as your team syncs more content.
        </p>
      ) : filtered.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          None in this category yet.
        </p>
      ) : (
        <div className="space-y-5">
          {TYPE_ORDER.filter((t) => grouped[t]?.length).map((type) => {
            const typeEntities = grouped[type]!;
            const colors = TYPE_COLORS[type];
            const isExpanded = expanded.has(type);
            // Only collapse when showing all types; when filtered to one type show everything
            const collapsed = !activeType && !isExpanded && typeEntities.length > COLLAPSED_LIMIT;
            const visible = collapsed ? typeEntities.slice(0, COLLAPSED_LIMIT) : typeEntities;
            const hidden = typeEntities.length - COLLAPSED_LIMIT;
            return (
              <div key={type}>
                {!activeType && (
                  <p
                    className="text-xs font-semibold uppercase tracking-wide mb-2"
                    style={{ color: colors.fill }}
                  >
                    {TYPE_LABELS[type]}
                  </p>
                )}
                <div className="space-y-0.5">
                  {visible.map((entity) => (
                    <div
                      key={entity.id}
                      className="w-full flex items-center gap-3 px-2 py-1.5 rounded-lg transition-colors text-left"
                      onMouseEnter={(e) =>
                        ((e.currentTarget as HTMLElement).style.background = "var(--bg-subtle)")
                      }
                      onMouseLeave={(e) =>
                        ((e.currentTarget as HTMLElement).style.background = "transparent")
                      }
                    >
                      <span className="text-sm truncate flex-1">{entity.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <div
                          className="h-1.5 rounded-full"
                          style={{
                            width: `${Math.max(8, (entity.memoryCount / maxCount) * 64)}px`,
                            background: colors.fill,
                            opacity: 0.65,
                          }}
                        />
                        <span
                          className="text-xs w-6 text-right tabular-nums"
                          style={{ color: "var(--text-dim)" }}
                        >
                          {entity.memoryCount}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                {collapsed && (
                  <button
                    onClick={() => setExpanded((prev) => new Set([...prev, type]))}
                    className="mt-1 px-2 py-1 text-xs rounded-md transition-colors"
                    style={{ color: "var(--text-muted)" }}
                    onMouseEnter={(e) =>
                      ((e.currentTarget as HTMLElement).style.background = "var(--bg-subtle)")
                    }
                    onMouseLeave={(e) =>
                      ((e.currentTarget as HTMLElement).style.background = "transparent")
                    }
                  >
                    + {hidden} more
                  </button>
                )}
                {isExpanded && !activeType && typeEntities.length > COLLAPSED_LIMIT && (
                  <button
                    onClick={() =>
                      setExpanded((prev) => {
                        const next = new Set(prev);
                        next.delete(type);
                        return next;
                      })
                    }
                    className="mt-1 px-2 py-1 text-xs rounded-md transition-colors"
                    style={{ color: "var(--text-muted)" }}
                    onMouseEnter={(e) =>
                      ((e.currentTarget as HTMLElement).style.background = "var(--bg-subtle)")
                    }
                    onMouseLeave={(e) =>
                      ((e.currentTarget as HTMLElement).style.background = "transparent")
                    }
                  >
                    Show less
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

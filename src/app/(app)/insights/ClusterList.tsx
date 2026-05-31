"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

type Cluster = {
  id: string;
  label: string;
  description: string | null;
  memoryCount: number;
};

export default function ClusterList() {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/memories/clusters")
      .then((r) => r.json())
      .then((data) => setClusters(data.clusters ?? []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <section className="flex items-center justify-center py-24">
        <div
          className="w-8 h-8 rounded-full border-[3px] border-t-transparent animate-spin"
          style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
        />
      </section>
    );
  }

  return (
    <section>
      {clusters.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          No topics yet — your team's context is organized automatically as your workspace grows.
        </p>
      ) : (
        <div className="space-y-3">
          {clusters.map((cluster) => (
            <Link
              key={cluster.id}
              href={`/insights/${cluster.id}`}
              className="card block w-full text-left p-4 transition-all"
              onMouseEnter={(e) =>
                ((e.currentTarget as HTMLElement).style.background = "var(--bg-subtle)")
              }
              onMouseLeave={(e) =>
                ((e.currentTarget as HTMLElement).style.background = "")
              }
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <span className="text-sm font-medium">{cluster.label}</span>
                <span
                  className="text-xs px-2 py-0.5 rounded-full shrink-0"
                  style={{ background: "var(--bg-subtle)", color: "var(--text-muted)" }}
                >
                  {cluster.memoryCount} {cluster.memoryCount === 1 ? "memory" : "memories"}
                </span>
              </div>
              {cluster.description && (
                <p
                  className="text-xs line-clamp-2"
                  style={{ color: "var(--text-muted)" }}
                >
                  {cluster.description}
                </p>
              )}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

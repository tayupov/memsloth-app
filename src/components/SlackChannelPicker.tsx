"use client";

import { useState, useEffect, useRef } from "react";

export interface SlackChannel {
  id: string;
  name: string;
}

interface Props {
  onSelect: (channels: SlackChannel[]) => void;
  teamName?: string | null;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  autoOpen?: boolean;
}

export default function SlackChannelPicker({
  onSelect,
  teamName,
  disabled,
  children,
  className,
  style,
  autoOpen,
}: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [channels, setChannels] = useState<SlackChannel[]>([]);
  const [filter, setFilter] = useState("");
  const didAutoOpen = useRef(false);

  useEffect(() => {
    if (autoOpen && !didAutoOpen.current) {
      didAutoOpen.current = true;
      handleOpen();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);

  async function handleOpen() {
    setOpen(true);
    setFilter("");
    setLoading(true);
    try {
      const res = await fetch("/api/integrations/slack/channels-list");
      if (!res.ok) return;
      const data = await res.json();
      setChannels((data.channels as SlackChannel[]) ?? []);
    } finally {
      setLoading(false);
    }
  }

  function handleSelect(channel: SlackChannel) {
    onSelect([channel]);
    setOpen(false);
  }

  const filtered = channels.filter((c) =>
    c.name.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <>
      <button
        onClick={handleOpen}
        disabled={disabled}
        className={className}
        style={style}
      >
        {children}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: "rgba(0,0,0,0.45)" }}
          onClick={() => setOpen(false)}
        >
          <div
            className="rounded-xl border w-[560px] max-h-[600px] flex flex-col overflow-hidden shadow-lg"
            style={{ background: "var(--bg)", borderColor: "var(--border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between px-4 py-3 border-b shrink-0"
              style={{ borderColor: "var(--border)" }}
            >
              <span className="text-sm font-medium">
                Add channel{teamName ? ` — ${teamName} on Slack` : " from Slack"}
              </span>
              <button
                onClick={() => setOpen(false)}
                className="text-sm leading-none opacity-40 hover:opacity-100 transition-opacity"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div
              className="px-3 py-2 border-b shrink-0"
              style={{ borderColor: "var(--border)" }}
            >
              <input
                autoFocus
                type="text"
                placeholder="Search channels…"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="w-full text-xs bg-transparent outline-none placeholder:opacity-40"
                style={{ color: "var(--text)" }}
              />
            </div>

            <div className="overflow-y-auto flex-1">
              {loading ? (
                <p className="text-xs px-4 py-3" style={{ color: "var(--text-muted)" }}>
                  Loading…
                </p>
              ) : filtered.length === 0 ? (
                <p className="text-xs px-4 py-3" style={{ color: "var(--text-muted)" }}>
                  {filter ? "No matching channels." : "No channels found."}
                </p>
              ) : (
                filtered.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => handleSelect(c)}
                    className="w-full text-left text-xs px-4 py-2.5 hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    #{c.name}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

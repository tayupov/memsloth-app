"use client";

import { useState } from "react";

export default function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      onClick={handleCopy}
      className="text-xs px-2 py-0.5 rounded transition-colors"
      style={{
        color: copied ? "var(--accent)" : "var(--text-muted)",
        background: "var(--bg-subtle)",
        border: "1px solid var(--border)",
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

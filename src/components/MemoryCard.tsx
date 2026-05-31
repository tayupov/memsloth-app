interface Props {
  content: string;
  tags: string[];
  sourceType?: string;
  createdAt: Date | string;
}

export default function MemoryCard({ content, tags, sourceType, createdAt }: Props) {
  const date = new Date(createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="card p-4">
      <p className="text-sm leading-relaxed mb-3">{content}</p>
      <div className="flex items-center gap-2 flex-wrap">
        {tags.map((tag) => (
          <span
            key={tag}
            className="text-xs px-2 py-0.5 rounded-full"
            style={{ background: "var(--bg-subtle)", color: "var(--text-muted)" }}
          >
            {tag}
          </span>
        ))}
        <div className="ml-auto flex items-center gap-2">
          {sourceType && (
            <span
              className="text-xs px-2 py-0.5 rounded-full"
              style={{ background: "var(--accent-dim)", color: "var(--accent)" }}
            >
              {sourceType}
            </span>
          )}
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
            {date}
          </span>
        </div>
      </div>
    </div>
  );
}

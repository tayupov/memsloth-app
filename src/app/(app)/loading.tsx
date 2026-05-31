export default function Loading() {
  return (
    <main className="flex-1 flex items-center justify-center">
      <div
        className="w-8 h-8 rounded-full border-[3px] border-t-transparent animate-spin"
        style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
      />
    </main>
  );
}

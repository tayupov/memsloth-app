import Image from "next/image";

export default function Avatar({
  name,
  image,
  size = 28,
}: {
  name: string | null;
  image: string | null;
  size?: number;
}) {
  const initials = name
    ? name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
    : "?";

  if (image) {
    return (
      <Image
        src={image}
        alt={name ?? "avatar"}
        width={size}
        height={size}
        className="rounded-full object-cover shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className="rounded-full flex items-center justify-center shrink-0 text-white font-medium"
      style={{ width: size, height: size, fontSize: size * 0.4, background: "var(--accent)" }}
    >
      {initials}
    </div>
  );
}

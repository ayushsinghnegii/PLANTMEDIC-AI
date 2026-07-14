"use client";

const ITEMS = [
  "Early Blight",
  "Powdery Mildew",
  "Apple Scab",
  "Late Blight",
  "Leaf Mold",
  "Septoria Leaf Spot",
  "Cedar Apple Rust",
  "Bacterial Spot",
  "Common Rust",
  "Gray Leaf Spot",
  "Leaf Scorch",
  "Yellow Leaf Curl",
  "Mosaic Virus",
  "Black Rot",
  "Esca",
  "Northern Leaf Blight",
];

export function Marquee() {
  const row = [...ITEMS, ...ITEMS];
  return (
    <div
      aria-hidden
      className="relative flex overflow-hidden border-y border-forest/10 bg-cream py-4"
    >
      <div className="pm-marquee flex shrink-0 items-center gap-8 pr-8">
        {row.map((item, i) => (
          <span key={i} className="flex items-center gap-8">
            <span className="label-eyebrow-lg whitespace-nowrap text-forest/70">
              {item}
            </span>
            <span className="text-moss">✶</span>
          </span>
        ))}
      </div>
      <div
        className="pm-marquee flex shrink-0 items-center gap-8 pr-8"
        aria-hidden
      >
        {row.map((item, i) => (
          <span key={`b-${i}`} className="flex items-center gap-8">
            <span className="label-eyebrow-lg whitespace-nowrap text-forest/70">
              {item}
            </span>
            <span className="text-moss">✶</span>
          </span>
        ))}
      </div>
    </div>
  );
}

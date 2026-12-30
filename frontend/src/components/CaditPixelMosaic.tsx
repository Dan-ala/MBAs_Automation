/** Decorative CADIT data-pixel mosaic matching the official brand manual. */

interface CaditPixelMosaicProps {
  variant?: "hero" | "sidebar";
}

const HERO_TILES: { col: number; row: number; color: string; opacity?: number }[] = [
  // Dense base rows (bottom-right cluster)
  { col: 7, row: 0, color: "#CBDAF0", opacity: 0.7 },
  { col: 9, row: 0, color: "#3D7CC9", opacity: 0.75 },
  { col: 10, row: 0, color: "#FFD300" },
  { col: 11, row: 0, color: "#004A93" },

  { col: 6, row: 1, color: "#CBDAF0", opacity: 0.65 },
  { col: 8, row: 1, color: "#004A93" },
  { col: 9, row: 1, color: "#00397A" },
  { col: 10, row: 1, color: "#3D7CC9" },
  { col: 11, row: 1, color: "#004A93" },

  { col: 4, row: 2, color: "#CBDAF0", opacity: 0.55 },
  { col: 5, row: 2, color: "#3D7CC9", opacity: 0.85 },
  { col: 6, row: 2, color: "#004A93" },
  { col: 7, row: 2, color: "#FFD300" },
  { col: 8, row: 2, color: "#00397A" },
  { col: 9, row: 2, color: "#004A93" },
  { col: 10, row: 2, color: "#3D7CC9" },
  { col: 11, row: 2, color: "#00397A" },

  { col: 2, row: 3, color: "#CBDAF0", opacity: 0.5 },
  { col: 3, row: 3, color: "#004A93" },
  { col: 4, row: 3, color: "#00397A" },
  { col: 5, row: 3, color: "#004A93" },
  { col: 6, row: 3, color: "#3D7CC9" },
  { col: 7, row: 3, color: "#004A93" },
  { col: 8, row: 3, color: "#00397A" },
  { col: 9, row: 3, color: "#FFD300" },
  { col: 10, row: 3, color: "#004A93" },
  { col: 11, row: 3, color: "#004A93" },

  { col: 0, row: 4, color: "#004A93", opacity: 0.85 },
  { col: 1, row: 4, color: "#3D7CC9" },
  { col: 2, row: 4, color: "#00397A" },
  { col: 3, row: 4, color: "#FFD300" },
  { col: 4, row: 4, color: "#004A93" },
  { col: 5, row: 4, color: "#00397A" },
  { col: 6, row: 4, color: "#004A93" },
  { col: 7, row: 4, color: "#3D7CC9" },
  { col: 8, row: 4, color: "#004A93" },
  { col: 9, row: 4, color: "#00397A" },
  { col: 10, row: 4, color: "#3D7CC9" },
  { col: 11, row: 4, color: "#004A93" },
];

export function CaditPixelMosaic({ variant = "hero" }: CaditPixelMosaicProps) {
  if (variant === "sidebar") {
    return (
      <svg
        viewBox="0 0 120 48"
        className="pointer-events-none h-10 w-28 opacity-75"
        aria-hidden="true"
      >
        <rect x="104" y="32" width="12" height="12" fill="#3D7CC9" />
        <rect x="88" y="32" width="12" height="12" fill="#FFD300" />
        <rect x="72" y="32" width="12" height="12" fill="#3D7CC9" fillOpacity="0.6" />
        <rect x="56" y="32" width="12" height="12" fill="#CBDAF0" fillOpacity="0.35" />
        <rect x="104" y="16" width="12" height="12" fill="#CBDAF0" fillOpacity="0.55" />
        <rect x="88" y="16" width="12" height="12" fill="#3D7CC9" fillOpacity="0.7" />
        <rect x="72" y="16" width="12" height="12" fill="#CBDAF0" fillOpacity="0.25" />
        <rect x="104" y="0" width="12" height="12" fill="#FFD300" fillOpacity="0.9" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 192 80"
      className="pointer-events-none h-20 w-48 shrink-0"
      aria-hidden="true"
    >
      {HERO_TILES.map((tile, idx) => (
        <rect
          key={idx}
          x={tile.col * 16}
          y={tile.row * 16}
          width={12}
          height={12}
          fill={tile.color}
          fillOpacity={tile.opacity ?? 1}
        />
      ))}
    </svg>
  );
}

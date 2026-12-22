import type { BiblicalMapPlace } from './bibleOverviewData';

interface BiblicalMapSvgProps {
  places: BiblicalMapPlace[];
  selectedPlaceId: string;
  onSelectPlace: (placeId: string) => void;
}

/**
 * Calm archival-editorial SVG map of the Ancient Near East & Eastern Mediterranean.
 * Uses theme-aware CSS variables so it renders cleanly in Light, Sepia, and Dark themes.
 */
export function BiblicalMapSvg({
  places,
  selectedPlaceId,
  onSelectPlace,
}: BiblicalMapSvgProps) {
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
      <svg
        viewBox="0 0 760 440"
        className="w-full h-auto block select-none"
        role="img"
        aria-label="Interactive map of biblical lands across the Mediterranean and Ancient Near East"
      >
        {/* Subtle Sea Canvas */}
        <rect x="0" y="0" width="760" height="440" fill="var(--bg-elevated)" />

        {/* Quiet Cartographic Graticule */}
        <g stroke="var(--border-subtle)" strokeWidth="0.75" opacity="0.7">
          <line x1="0" y1="110" x2="760" y2="110" strokeDasharray="3 6" />
          <line x1="0" y1="220" x2="760" y2="220" strokeDasharray="3 6" />
          <line x1="0" y1="330" x2="760" y2="330" strokeDasharray="3 6" />
          <line x1="190" y1="0" x2="190" y2="440" strokeDasharray="3 6" />
          <line x1="380" y1="0" x2="380" y2="440" strokeDasharray="3 6" />
          <line x1="570" y1="0" x2="570" y2="440" strokeDasharray="3 6" />
        </g>

        {/* Simplified Ancient Landmasses (Archival Paper Tone) */}
        <g
          fill="var(--bg-surface)"
          stroke="var(--border-strong)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        >
          {/* Italy & Southern Europe */}
          <path d="M 30 0 L 210 0 L 188 70 L 146 116 L 160 156 L 136 176 L 106 142 L 72 95 L 30 62 Z" />
          {/* Greece & Macedonia */}
          <path d="M 192 0 L 348 0 L 332 82 L 296 114 L 270 152 L 246 196 L 218 192 L 204 146 L 184 96 Z" />
          {/* Asia Minor, Levant, Mesopotamia & Arabia */}
          <path d="M 342 0 L 760 0 L 760 440 L 502 440 L 456 392 L 424 356 L 408 386 L 388 342 L 418 308 L 434 260 L 456 194 L 444 176 L 372 174 L 326 144 L 320 96 L 354 68 Z" />
          {/* Egypt & North Africa */}
          <path d="M 0 282 L 266 290 L 338 302 L 384 316 L 404 374 L 436 440 L 0 440 Z" />
          {/* Cyprus */}
          <ellipse cx="410" cy="212" rx="18" ry="7" />
          {/* Crete */}
          <ellipse cx="276" cy="232" rx="28" ry="6" />
        </g>

        {/* Major Biblical Rivers & Inland Waters */}
        <g fill="none" stroke="var(--accent)" strokeWidth="1.5" opacity="0.45">
          {/* Nile River */}
          <path d="M 352 436 C 344 390 350 348 348 306" />
          <path d="M 348 306 L 332 298 M 348 306 L 364 301" />
          {/* Jordan River */}
          <path d="M 464 226 C 466 248 466 268 464 294" />
          {/* Euphrates River */}
          <path d="M 526 130 C 556 186 594 232 678 318" />
          {/* Tigris River */}
          <path d="M 578 124 C 618 182 652 246 694 314" />
        </g>

        {/* Sea of Galilee & Dead Sea */}
        <ellipse cx="464" cy="236" rx="4.5" ry="6.5" fill="var(--bg-elevated)" stroke="var(--accent)" strokeWidth="1" opacity="0.7" />
        <ellipse cx="464" cy="292" rx="5.5" ry="11" fill="var(--bg-elevated)" stroke="var(--accent)" strokeWidth="1" opacity="0.7" />

        {/* Subtle Region Typography */}
        <g
          fill="var(--text-muted)"
          fontSize="10.5"
          fontStyle="italic"
          letterSpacing="0.08em"
          opacity="0.75"
        >
          <text x="200" y="264">Mediterranean Sea</text>
          <text x="530" y="102">Asia Minor &amp; Syria</text>
          <text x="598" y="218">Mesopotamia</text>
          <text x="236" y="372">Egypt &amp; North Africa</text>
          <text x="518" y="388">Arabian Wilderness</text>
        </g>

        {/* Compass Rose (Minimal Editorial) */}
        <g transform="translate(64, 384)" stroke="var(--text-muted)" fill="var(--text-muted)" opacity="0.65">
          <line x1="0" y1="-16" x2="0" y2="16" strokeWidth="1" />
          <line x1="-12" y1="0" x2="12" y2="0" strokeWidth="1" />
          <polygon points="0,-18 -3,-10 3,-10" />
          <text x="-3.5" y="-22" fontSize="9" fontWeight="600" stroke="none">N</text>
        </g>

        {/* Interactive Biblical Locations */}
        {places.map((place) => {
          const isSelected = place.id === selectedPlaceId;
          // Slight smart label offsets so nearby Judean towns never collide
          let labelDx = 11;
          let labelDy = 4;
          let textAnchor: 'start' | 'end' = 'start';

          if (place.id === 'jerusalem') {
            labelDx = -11;
            labelDy = -4;
            textAnchor = 'end';
          } else if (place.id === 'bethlehem') {
            labelDx = -11;
            labelDy = 10;
            textAnchor = 'end';
          } else if (place.id === 'galilee') {
            labelDx = -11;
            labelDy = -2;
            textAnchor = 'end';
          } else if (place.id === 'jordan-river') {
            labelDx = 12;
            labelDy = 4;
          } else if (place.id === 'egypt') {
            labelDx = -12;
            labelDy = 5;
            textAnchor = 'end';
          } else if (place.id === 'rome') {
            labelDx = 11;
            labelDy = 4;
          } else if (place.id === 'ur') {
            labelDx = -11;
            labelDy = 12;
            textAnchor = 'end';
          }

          return (
            <g
              key={place.id}
              transform={`translate(${place.x}, ${place.y})`}
              onClick={() => onSelectPlace(place.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPlace(place.id);
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={`${place.name} (${place.region})`}
              className="cursor-pointer focus:outline-none"
            >
              {/* Generous invisible hit target for touch */}
              <circle r="18" fill="transparent" />
              {isSelected && (
                <circle
                  r="12"
                  fill="var(--accent)"
                  opacity="0.18"
                />
              )}
              <circle
                r={isSelected ? 6.5 : 4.8}
                fill={isSelected ? 'var(--accent)' : 'var(--bg-surface)'}
                stroke="var(--accent)"
                strokeWidth={isSelected ? 2.2 : 1.8}
              />
              <text
                x={labelDx}
                y={labelDy}
                textAnchor={textAnchor}
                fontSize={isSelected ? '12' : '11'}
                fontWeight={isSelected ? '600' : '500'}
                fill={isSelected ? 'var(--text-primary)' : 'var(--text-secondary)'}
                paintOrder="stroke"
                stroke="var(--bg-surface)"
                strokeWidth="3.5"
                strokeLinejoin="round"
              >
                {place.id === 'galilee' ? 'Galilee' : place.id === 'egypt' ? 'Egypt' : place.id === 'ur' ? 'Ur' : place.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

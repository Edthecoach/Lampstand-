import { useMemo } from 'react';
import { formatVerseRef } from '../../core/types/models';
import {
  BOOK_CANON_ORDER,
  RELATION_LABELS,
  type CrossRefRelation,
  type CrossReferenceLink,
} from './crossRefData';

interface CrossRefConnectionMapProps {
  sourceBookId: string;
  sourceBookName: string;
  sourceChapter: number;
  links: CrossReferenceLink[];
  activeLinkId: string | null;
  onSelectLink: (linkId: string) => void;
}

const RELATION_STROKE: Record<CrossRefRelation, { stroke: string; dash?: string }> = {
  fulfillment: { stroke: 'var(--accent)' },
  quotation: { stroke: 'var(--hl-amber-swatch)' },
  parallel: { stroke: 'var(--hl-sky-swatch)' },
  echo: { stroke: 'var(--hl-lavender-swatch)', dash: '4 3' },
  theme: { stroke: 'var(--hl-sage-swatch)', dash: '2 3' },
};

const CANON_LANDMARKS = [
  { label: 'Gen', order: 1 },
  { label: 'Psa', order: 19 },
  { label: 'Isa', order: 23 },
  { label: 'Mat', order: 40 },
  { label: 'Rom', order: 45 },
  { label: 'Rev', order: 66 },
];

export function CrossRefConnectionMap({
  sourceBookId,
  sourceBookName,
  sourceChapter,
  links,
  activeLinkId,
  onSelectLink,
}: CrossRefConnectionMapProps) {
  const width = 460;
  const height = 178;
  const padX = 24;
  const baselineY = 136;

  const orderToX = (order: number) => {
    const clamped = Math.max(1, Math.min(66, order));
    return padX + ((clamped - 1) / 65) * (width - padX * 2);
  };

  const sourceOrder = BOOK_CANON_ORDER[sourceBookId]?.order ?? 1;
  const sourceX = orderToX(sourceOrder);
  const otEndX = orderToX(39.5);

  const arcGeometries = useMemo(() => {
    return links.map((link, idx) => {
      const targetX = orderToX(link.targetBookOrder);
      const distance = Math.abs(targetX - sourceX);
      const midX = (sourceX + targetX) / 2;
      // Same-book connections get a gentle compact loop; cross-canon arcs rise gracefully by distance
      const arcHeight =
        distance < 10
          ? 34 + (idx % 3) * 14
          : Math.min(104, 34 + distance * 0.28 + (idx % 2) * 8);
      const controlY = baselineY - arcHeight;
      const path =
        distance < 10
          ? `M ${sourceX} ${baselineY} C ${sourceX - 24} ${controlY}, ${sourceX + 24} ${controlY}, ${targetX + 4} ${baselineY}`
          : `M ${sourceX} ${baselineY} Q ${midX} ${controlY} ${targetX} ${baselineY}`;

      return {
        link,
        targetX: distance < 10 ? targetX + 4 : targetX,
        path,
        style: RELATION_STROKE[link.relation],
      };
    });
  }, [links, sourceX]);

  const activeLink = links.find((l) => l.id === activeLinkId) ?? links[0] ?? null;

  return (
    <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3.5 space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold text-[var(--text-primary)]">
          Canonical connection map
        </p>
        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
          {links.length} {links.length === 1 ? 'link' : 'links'}
        </p>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Visual Scripture cross-reference arc map for ${sourceBookName} ${sourceChapter}`}
      >
        {/* OT / NT Canon divider */}
        <line
          x1={otEndX}
          y1={18}
          x2={otEndX}
          y2={baselineY + 8}
          stroke="var(--border-subtle)"
          strokeDasharray="3 3"
          strokeWidth={1}
        />
        <text
          x={padX}
          y={16}
          fill="var(--text-muted)"
          fontSize="9.5"
          fontWeight="500"
        >
          Old Testament (39 books)
        </text>
        <text
          x={width - padX}
          y={16}
          textAnchor="end"
          fill="var(--text-muted)"
          fontSize="9.5"
          fontWeight="500"
        >
          New Testament (27 books)
        </text>

        {/* Baseline representing Genesis -> Revelation */}
        <line
          x1={padX}
          y1={baselineY}
          x2={width - padX}
          y2={baselineY}
          stroke="var(--border-strong)"
          strokeWidth={1.5}
          strokeLinecap="round"
        />

        {/* Subtle canonical landmark ticks */}
        {CANON_LANDMARKS.map((lm) => {
          const x = orderToX(lm.order);
          return (
            <g key={lm.label}>
              <line
                x1={x}
                y1={baselineY}
                x2={x}
                y2={baselineY + 5}
                stroke="var(--border-strong)"
                strokeWidth={1}
              />
              <text
                x={x}
                y={baselineY + 18}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="9"
              >
                {lm.label}
              </text>
            </g>
          );
        })}

        {/* Cross-reference arcs */}
        {arcGeometries.map(({ link, targetX, path, style }) => {
          const isActive = activeLink?.id === link.id;
          return (
            <g
              key={link.id}
              onClick={() => onSelectLink(link.id)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`Inspect connection to ${formatVerseRef(link.target, link.targetBookName)} (${RELATION_LABELS[link.relation]})`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectLink(link.id);
                }
              }}
            >
              {/* Wider invisible hit target for easy click/tap */}
              <path d={path} fill="none" stroke="transparent" strokeWidth={12} />
              <path
                d={path}
                fill="none"
                stroke={style.stroke}
                strokeDasharray={style.dash}
                strokeWidth={isActive ? 2.6 : 1.5}
                strokeOpacity={isActive ? 1 : 0.45}
                className="transition-opacity"
              />
              <circle
                cx={targetX}
                cy={baselineY}
                r={isActive ? 5 : 3.5}
                fill={isActive ? style.stroke : 'var(--bg-surface)'}
                stroke={style.stroke}
                strokeWidth={1.8}
              />
            </g>
          );
        })}

        {/* Current passage anchor node */}
        <circle
          cx={sourceX}
          cy={baselineY}
          r={6}
          fill="var(--accent)"
          stroke="var(--bg-surface)"
          strokeWidth={2}
        />
        <text
          x={Math.max(54, Math.min(width - 54, sourceX))}
          y={baselineY + 34}
          textAnchor="middle"
          fill="var(--accent)"
          fontSize="10"
          fontWeight="600"
        >
          {sourceBookName} {sourceChapter}
        </text>
      </svg>

      {activeLink && (
        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[var(--text-primary)] font-medium">
            {formatVerseRef(activeLink.source, sourceBookName)} →{' '}
            {formatVerseRef(activeLink.target, activeLink.targetBookName)}
          </span>
          <span className="text-[var(--text-muted)]">
            {RELATION_LABELS[activeLink.relation]}
          </span>
        </div>
      )}
    </div>
  );
}

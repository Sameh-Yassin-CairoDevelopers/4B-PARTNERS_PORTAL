import { useEffect, useId, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useI18n } from '../../lib/i18n.ts';

export interface CurvedNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badgeCount?: number;
}

interface CurvedBottomNavProps {
  items: CurvedNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
  docked?: boolean;
}

const BAR_HEIGHT = 62;
const PILL_RADIUS = 24;
const PUCK_SIZE = 46;
const PUCK_RADIUS = PUCK_SIZE / 2;
const PUCK_TOP_OFFSET = -16; // center Y = 7px inside bar; bottom = 30px
const CRADLE_RADIUS = 27.5; // concentric with puck (4.5px uniform circular halo)
const FILLET_RADIUS = 8;

// Precomputed tangent geometry for circular cradle centered at (cx, 7)
const PUCK_CENTER_Y = PUCK_TOP_OFFSET + PUCK_RADIUS; // 7
const FILLET_DY = FILLET_RADIUS - PUCK_CENTER_Y; // 1
const SHOULDER_DX = Math.sqrt(
  (CRADLE_RADIUS + FILLET_RADIUS) ** 2 - FILLET_DY ** 2
); // ~35.4859
const TANGENT_DX = SHOULDER_DX * (CRADLE_RADIUS / (CRADLE_RADIUS + FILLET_RADIUS)); // ~27.4891
const TANGENT_Y = FILLET_RADIUS - FILLET_DY * (FILLET_RADIUS / (CRADLE_RADIUS + FILLET_RADIUS)); // ~7.7746

function buildBarFillPath(width: number, cx: number): string {
  const x0 = cx - SHOULDER_DX;
  const x1 = cx - TANGENT_DX;
  const x2 = cx + TANGENT_DX;
  const x3 = cx + SHOULDER_DX;
  const y1 = TANGENT_Y.toFixed(2);

  return [
    `M -60 0`,
    `L ${x0.toFixed(2)} 0`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x1.toFixed(2)} ${y1}`,
    `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 0 ${x2.toFixed(2)} ${y1}`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x3.toFixed(2)} 0`,
    `L ${width + 60} 0`,
    `L ${width + 60} ${BAR_HEIGHT}`,
    `L -60 ${BAR_HEIGHT}`,
    `Z`,
  ].join(' ');
}

function buildTopRimPath(width: number, cx: number): string {
  const x0 = cx - SHOULDER_DX;
  const x1 = cx - TANGENT_DX;
  const x2 = cx + TANGENT_DX;
  const x3 = cx + SHOULDER_DX;
  const y1 = TANGENT_Y.toFixed(2);

  return [
    `M -60 0.6`,
    `L ${x0.toFixed(2)} 0.6`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x1.toFixed(2)} ${y1}`,
    `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 0 ${x2.toFixed(2)} ${y1}`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x3.toFixed(2)} 0.6`,
    `L ${width + 60} 0.6`,
  ].join(' ');
}

function easeOutBackSoft(t: number): number {
  const c1 = 1.15;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Floating pill bottom navigation bar with a true 1:1 pixel circular cradle
 * synchronized at 60fps with the lifted active circular puck across RTL & LTR.
 * When `docked` is true, renders inside a non-overlapping shrink-0 flex dock
 * so scrolling content terminates cleanly above the bar.
 */
export function CurvedBottomNav({
  items,
  activeId,
  onSelect,
  className = '',
  docked = false,
}: CurvedBottomNavProps) {
  const { lang, isRtl } = useI18n();
  const count = items.length;
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeId)
  );

  const clipId = `nav-pill-clip-${useId().replace(/:/g, '')}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fillPathRef = useRef<SVGPathElement | null>(null);
  const rimPathRef = useRef<SVGPathElement | null>(null);
  const puckRef = useRef<HTMLDivElement | null>(null);

  const [barWidth, setBarWidth] = useState(372);
  const animatedXRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setBarWidth(next);
    };

    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // RTL: index 0 is on the RIGHT; LTR: index 0 is on the LEFT
  const safeCount = Math.max(1, count);
  const targetX = isRtl
    ? ((safeCount - 1 - activeIndex + 0.5) / safeCount) * barWidth
    : ((activeIndex + 0.5) / safeCount) * barWidth;

  // Synchronize SVG circular cradle path & floating puck position smoothly at 60fps
  useEffect(() => {
    const applyPosition = (cx: number) => {
      animatedXRef.current = cx;
      if (fillPathRef.current) {
        fillPathRef.current.setAttribute('d', buildBarFillPath(barWidth, cx));
      }
      if (rimPathRef.current) {
        rimPathRef.current.setAttribute('d', buildTopRimPath(barWidth, cx));
      }
      if (puckRef.current) {
        puckRef.current.style.transform = `translate3d(${(cx - PUCK_RADIUS).toFixed(2)}px, 0, 0)`;
      }
    };

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const startX = animatedXRef.current;
    if (startX === null || prefersReducedMotion || Math.abs(targetX - startX) < 0.5) {
      applyPosition(targetX);
      return;
    }

    const duration = 280;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = easeOutBackSoft(progress);
      const current = startX + (targetX - startX) * eased;
      applyPosition(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        applyPosition(targetX);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [targetX, barWidth]);

  if (count === 0) return null;

  const initialX = animatedXRef.current ?? targetX;

  return (
    <nav
      aria-label={lang === 'ar' ? 'التنقل السفلي' : 'Bottom navigation'}
      className={
        docked
          ? `relative shrink-0 z-30 flex justify-center px-3 pt-[18px] pb-safe ${className}`
          : `fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none px-3 pb-safe ${className}`
      }
      style={docked ? { backgroundColor: 'var(--app-bg)' } : undefined}
    >
      <div
        ref={containerRef}
        className="pointer-events-auto relative w-full max-w-[460px] mb-1 select-none"
        style={{ filter: 'drop-shadow(var(--nav-bar-shadow))' }}
      >
        {/* True-aspect-ratio SVG pill with exact circular cradle around active puck */}
        <svg
          width={barWidth}
          height={BAR_HEIGHT}
          viewBox={`0 0 ${barWidth} ${BAR_HEIGHT}`}
          className="w-full h-[62px] block overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                x="0"
                y="0"
                width={barWidth}
                height={BAR_HEIGHT}
                rx={PILL_RADIUS}
                ry={PILL_RADIUS}
              />
            </clipPath>
          </defs>

          <g clipPath={`url(#${clipId})`}>
            <path
              ref={fillPathRef}
              d={buildBarFillPath(barWidth, initialX)}
              fill="var(--nav-bar-bg)"
            />
            <path
              ref={rimPathRef}
              d={buildTopRimPath(barWidth, initialX)}
              fill="none"
              stroke="var(--nav-bar-border)"
              strokeWidth="1.25"
            />
            <path
              d={`M 0.6 0 L 0.6 ${BAR_HEIGHT - PILL_RADIUS} A ${PILL_RADIUS - 0.6} ${PILL_RADIUS - 0.6} 0 0 0 ${PILL_RADIUS} ${BAR_HEIGHT - 0.6} L ${barWidth - PILL_RADIUS} ${BAR_HEIGHT - 0.6} A ${PILL_RADIUS - 0.6} ${PILL_RADIUS - 0.6} 0 0 0 ${barWidth - 0.6} ${BAR_HEIGHT - PILL_RADIUS} L ${barWidth - 0.6} 0`}
              fill="none"
              stroke="var(--nav-bar-border)"
              strokeWidth="1"
            />
          </g>
        </svg>

        {/* Floating circular active puck synchronized with the circular cradle */}
        <div
          ref={puckRef}
          aria-hidden="true"
          className="absolute left-0 rounded-full flex items-center justify-center pointer-events-none will-change-transform"
          style={{
            top: `${PUCK_TOP_OFFSET}px`,
            width: `${PUCK_SIZE}px`,
            height: `${PUCK_SIZE}px`,
            transform: `translate3d(${(initialX - PUCK_RADIUS).toFixed(2)}px, 0, 0)`,
            backgroundColor: 'var(--nav-active-bg)',
            boxShadow: 'var(--nav-active-glow)',
          }}
        >
          {(() => {
            const ActiveIcon = items[activeIndex]?.icon;
            return ActiveIcon ? (
              <ActiveIcon
                className="w-[20px] h-[20px] transition-transform duration-200"
                style={{ color: 'var(--nav-active-icon)' }}
                strokeWidth={2.3}
              />
            ) : null;
          })()}
        </div>

        {/* Interactive Tab Buttons */}
        <div
          className="absolute inset-0 grid items-end"
          style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
        >
          {items.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className="relative h-[62px] flex flex-col items-center justify-end pb-2 px-1 active:scale-[0.94] transition-transform focus:outline-none"
                aria-current={active ? 'page' : undefined}
              >
                {!active && (
                  <span
                    className="relative mb-1 transition-opacity"
                    style={{ color: 'var(--nav-label-inactive)' }}
                  >
                    <Icon className="w-[19px] h-[19px]" strokeWidth={1.85} />
                    {item.badgeCount !== undefined && item.badgeCount > 0 && (
                      <span
                        className="absolute -top-1.5 -start-2.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold leading-none inline-flex items-center justify-center tabular-nums shadow"
                        style={{
                          backgroundColor: 'var(--nav-active-bg)',
                          color: 'var(--nav-active-icon)',
                        }}
                      >
                        {item.badgeCount > 99 ? '99+' : item.badgeCount}
                      </span>
                    )}
                  </span>
                )}
                <span
                  className={`text-[10.5px] leading-none whitespace-nowrap transition-colors ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                  style={{
                    color: active ? 'var(--nav-label-active)' : 'var(--nav-label-inactive)',
                  }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

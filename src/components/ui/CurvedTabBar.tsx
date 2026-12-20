import { useEffect, useId, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useI18n } from '../../lib/i18n.ts';

export interface CurvedTabItem {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  disabled?: boolean;
}

interface CurvedTabBarProps {
  items: CurvedTabItem[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
  className?: string;
  maxWidthClass?: string;
}

const BAR_HEIGHT = 50;
const PILL_RADIUS = 18;
const PUCK_SIZE = 36;
const PUCK_RADIUS = PUCK_SIZE / 2;
const PUCK_TOP_OFFSET = -13; // center Y = 5px inside bar
const CRADLE_RADIUS = 21.5; // concentric 3.5px circular halo around puck
const FILLET_RADIUS = 6.5;

// Precomputed tangent geometry for circular cradle centered at (cx, 5)
const PUCK_CENTER_Y = PUCK_TOP_OFFSET + PUCK_RADIUS; // 5
const FILLET_DY = FILLET_RADIUS - PUCK_CENTER_Y; // 1.5
const SHOULDER_DX = Math.sqrt((CRADLE_RADIUS + FILLET_RADIUS) ** 2 - FILLET_DY ** 2); // ~27.96
const TANGENT_DX = SHOULDER_DX * (CRADLE_RADIUS / (CRADLE_RADIUS + FILLET_RADIUS)); // ~21.47
const TANGENT_Y = FILLET_RADIUS - FILLET_DY * (FILLET_RADIUS / (CRADLE_RADIUS + FILLET_RADIUS)); // ~6.15

function buildBarFillPath(width: number, cx: number): string {
  const x0 = cx - SHOULDER_DX;
  const x1 = cx - TANGENT_DX;
  const x2 = cx + TANGENT_DX;
  const x3 = cx + SHOULDER_DX;
  const y1 = TANGENT_Y.toFixed(2);

  return [
    `M -40 0`,
    `L ${x0.toFixed(2)} 0`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x1.toFixed(2)} ${y1}`,
    `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 0 ${x2.toFixed(2)} ${y1}`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x3.toFixed(2)} 0`,
    `L ${width + 40} 0`,
    `L ${width + 40} ${BAR_HEIGHT}`,
    `L -40 ${BAR_HEIGHT}`,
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
    `M -40 0.6`,
    `L ${x0.toFixed(2)} 0.6`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x1.toFixed(2)} ${y1}`,
    `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 0 ${x2.toFixed(2)} ${y1}`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x3.toFixed(2)} 0.6`,
    `L ${width + 40} 0.6`,
  ].join(' ');
}

function easeOutBackSoft(t: number): number {
  const c1 = 1.05;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Reusable curved-cradle segmented tab bar modeled directly on CurvedBottomNav.
 * Automatically adapts to RTL/LTR, supports active / inactive / disabled tabs,
 * and inherits all 6 portal themes via --tab-* CSS custom properties.
 */
export function CurvedTabBar({
  items,
  activeId,
  onSelect,
  ariaLabel,
  className = '',
  maxWidthClass = 'w-full',
}: CurvedTabBarProps) {
  const { lang, isRtl } = useI18n();
  const count = items.length;
  const rawIndex = items.findIndex((item) => item.id === activeId);
  const activeIndex = rawIndex >= 0 ? rawIndex : 0;

  const clipId = `tab-pill-clip-${useId().replace(/:/g, '')}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fillPathRef = useRef<SVGPathElement | null>(null);
  const rimPathRef = useRef<SVGPathElement | null>(null);
  const puckRef = useRef<HTMLDivElement | null>(null);

  const [barWidth, setBarWidth] = useState(360);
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

  const safeCount = Math.max(1, count);
  const targetX = isRtl
    ? ((safeCount - 1 - activeIndex + 0.5) / safeCount) * barWidth
    : ((activeIndex + 0.5) / safeCount) * barWidth;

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

    const duration = 260;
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
  const ActiveIcon = items[activeIndex]?.icon;

  return (
    <div className={`pt-[15px] ${maxWidthClass} ${className}`}>
      <div
        ref={containerRef}
        role="tablist"
        aria-label={ariaLabel || (lang === 'ar' ? 'التبويبات' : 'Tabs')}
        className="relative w-full select-none"
        style={{ filter: 'drop-shadow(var(--tab-bar-shadow))' }}
      >
        <svg
          width={barWidth}
          height={BAR_HEIGHT}
          viewBox={`0 0 ${barWidth} ${BAR_HEIGHT}`}
          className="w-full h-[50px] block overflow-visible"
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
              fill="var(--tab-bar-bg)"
            />
            <path
              ref={rimPathRef}
              d={buildTopRimPath(barWidth, initialX)}
              fill="none"
              stroke="var(--tab-bar-border)"
              strokeWidth="1.2"
            />
            <path
              d={`M 0.6 0 L 0.6 ${BAR_HEIGHT - PILL_RADIUS} A ${PILL_RADIUS - 0.6} ${PILL_RADIUS - 0.6} 0 0 0 ${PILL_RADIUS} ${BAR_HEIGHT - 0.6} L ${barWidth - PILL_RADIUS} ${BAR_HEIGHT - 0.6} A ${PILL_RADIUS - 0.6} ${PILL_RADIUS - 0.6} 0 0 0 ${barWidth - 0.6} ${BAR_HEIGHT - PILL_RADIUS} L ${barWidth - 0.6} 0`}
              fill="none"
              stroke="var(--tab-bar-border)"
              strokeWidth="1"
            />
          </g>
        </svg>

        {/* Lifted circular puck */}
        <div
          ref={puckRef}
          aria-hidden="true"
          className="absolute left-0 rounded-full flex items-center justify-center pointer-events-none will-change-transform"
          style={{
            top: `${PUCK_TOP_OFFSET}px`,
            width: `${PUCK_SIZE}px`,
            height: `${PUCK_SIZE}px`,
            transform: `translate3d(${(initialX - PUCK_RADIUS).toFixed(2)}px, 0, 0)`,
            backgroundColor: 'var(--tab-active-bg)',
            boxShadow: 'var(--tab-active-glow)',
          }}
        >
          {ActiveIcon && (
            <ActiveIcon
              className="w-[17px] h-[17px] transition-transform duration-200"
              style={{ color: 'var(--tab-active-icon)' }}
              strokeWidth={2.3}
            />
          )}
        </div>

        {/* Interactive Tab Buttons */}
        <div
          className="absolute inset-0 grid items-end"
          style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
        >
          {items.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeId;
            const disabled = Boolean(item.disabled);
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-disabled={disabled || undefined}
                disabled={disabled}
                onClick={() => {
                  if (!disabled) onSelect(item.id);
                }}
                className={`relative h-[50px] flex flex-col items-center justify-end pb-1.5 px-1 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-xl ${
                  disabled
                    ? 'cursor-not-allowed opacity-70'
                    : 'cursor-pointer active:scale-[0.95] hover:brightness-110'
                }`}
              >
                {!active && (
                  <span
                    className="mb-0.5 inline-flex items-center justify-center transition-opacity"
                    style={{
                      color: disabled ? 'var(--tab-disabled-text)' : 'var(--tab-inactive-text)',
                    }}
                  >
                    <Icon className="w-[15px] h-[15px]" strokeWidth={1.9} />
                  </span>
                )}
                <span
                  className={`text-[10.5px] sm:text-[11.5px] leading-tight whitespace-nowrap truncate max-w-full transition-colors ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                  style={{
                    color: disabled
                      ? 'var(--tab-disabled-text)'
                      : active
                        ? 'var(--tab-active-text)'
                        : 'var(--tab-inactive-text)',
                  }}
                >
                  {item.label}
                  {item.count !== undefined && (
                    <span className="tabular-nums opacity-85 ms-1">({item.count})</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

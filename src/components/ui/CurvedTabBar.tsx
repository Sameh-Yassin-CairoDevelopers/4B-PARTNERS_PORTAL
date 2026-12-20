import { useEffect, useId, useRef, useState } from 'react';
import { Search, X, type LucideIcon } from 'lucide-react';
import { useI18n } from '../../lib/i18n.ts';

export interface CurvedTabItem {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  disabled?: boolean;
}

export interface CurvedTabSearchConfig {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel?: string;
}

interface CurvedTabBarProps {
  items: CurvedTabItem[];
  activeId: string;
  onSelect: (id: string) => void;
  search?: CurvedTabSearchConfig;
  ariaLabel?: string;
  className?: string;
  maxWidthClass?: string;
}

const DEFAULT_HEIGHT = 64;
const PILL_RADIUS = 20;
const PUCK_HEIGHT = 46;
const PUCK_RADIUS = PUCK_HEIGHT / 2; // 23
const PUCK_BOTTOM_OFFSET = -15; // protrudes 15px below bar edge
const PUCK_FROM_BOTTOM = PUCK_RADIUS + PUCK_BOTTOM_OFFSET; // 8
const CRADLE_RADIUS = 27; // concentric 4px halo around the 23px pill half-height
const FILLET_RADIUS = 8; // equals PUCK_FROM_BOTTOM -> exact G1 tangent at equator

const SHOULDER_DX = CRADLE_RADIUS + FILLET_RADIUS; // 35
const TANGENT_DX = CRADLE_RADIUS; // 27
const TANGENT_FROM_BOTTOM = FILLET_RADIUS; // 8

function buildBarFillPath(
  width: number,
  height: number,
  cx: number,
  straightHalf: number
): string {
  const sh = Math.max(0, straightHalf);
  const xLTop = cx - sh;
  const xRTop = cx + sh;
  const x0 = xLTop - SHOULDER_DX;
  const x1 = xLTop - TANGENT_DX;
  const x2 = xRTop + TANGENT_DX;
  const x3 = xRTop + SHOULDER_DX;
  const yBottom = height;
  const y1 = (height - TANGENT_FROM_BOTTOM).toFixed(2);
  const yCeiling = (height - PUCK_FROM_BOTTOM - CRADLE_RADIUS).toFixed(2);

  return [
    `M -48 0`,
    `L ${width + 48} 0`,
    `L ${width + 48} ${yBottom}`,
    `L ${x3.toFixed(2)} ${yBottom}`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x2.toFixed(2)} ${y1}`,
    `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 0 ${xRTop.toFixed(2)} ${yCeiling}`,
    `L ${xLTop.toFixed(2)} ${yCeiling}`,
    `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 0 ${x1.toFixed(2)} ${y1}`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 1 ${x0.toFixed(2)} ${yBottom}`,
    `L -48 ${yBottom}`,
    `Z`,
  ].join(' ');
}

function buildBottomRimPath(
  width: number,
  height: number,
  cx: number,
  straightHalf: number
): string {
  const sh = Math.max(0, straightHalf);
  const xLTop = cx - sh;
  const xRTop = cx + sh;
  const x0 = xLTop - SHOULDER_DX;
  const x1 = xLTop - TANGENT_DX;
  const x2 = xRTop + TANGENT_DX;
  const x3 = xRTop + SHOULDER_DX;
  const yRim = (height - 0.6).toFixed(2);
  const y1 = (height - TANGENT_FROM_BOTTOM).toFixed(2);
  const yCeiling = (height - PUCK_FROM_BOTTOM - CRADLE_RADIUS).toFixed(2);

  return [
    `M -48 ${yRim}`,
    `L ${x0.toFixed(2)} ${yRim}`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 0 ${x1.toFixed(2)} ${y1}`,
    `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 1 ${xLTop.toFixed(2)} ${yCeiling}`,
    `L ${xRTop.toFixed(2)} ${yCeiling}`,
    `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 1 ${x2.toFixed(2)} ${y1}`,
    `A ${FILLET_RADIUS} ${FILLET_RADIUS} 0 0 0 ${x3.toFixed(2)} ${yRim}`,
    `L ${width + 48} ${yRim}`,
  ].join(' ');
}

function easeOutBackSoft(t: number): number {
  const c1 = 1.05;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Full-width curved-cradle segmented tab bar with a generously proportioned
 * downward-pointing glowing oval pill. Icon size, font size, and gap scale
 * mathematically together with the pill width inside each tab slot.
 */
export function CurvedTabBar({
  items,
  activeId,
  onSelect,
  search,
  ariaLabel,
  className = '',
  maxWidthClass = 'w-full',
}: CurvedTabBarProps) {
  const { lang, isRtl } = useI18n();
  const count = items.length;
  const rawIndex = items.findIndex((item) => item.id === activeId);
  const activeIndex = rawIndex >= 0 ? rawIndex : 0;

  const clipId = `tab-pill-clip-${useId().replace(/:/g, '')}`;
  const barRef = useRef<HTMLDivElement | null>(null);
  const tabsZoneRef = useRef<HTMLDivElement | null>(null);
  const fillPathRef = useRef<SVGPathElement | null>(null);
  const rimPathRef = useRef<SVGPathElement | null>(null);
  const puckRef = useRef<HTMLDivElement | null>(null);

  const [metrics, setMetrics] = useState({
    barWidth: 720,
    barHeight: DEFAULT_HEIGHT,
    tabsLeft: 0,
    tabsWidth: 720,
  });

  const animatedStateRef = useRef<{ cx: number; sh: number } | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const barEl = barRef.current;
    const zoneEl = tabsZoneRef.current;
    if (!barEl) return;

    const measure = () => {
      const barRect = barEl.getBoundingClientRect();
      const zoneRect = zoneEl?.getBoundingClientRect();
      const barWidth = Math.max(120, Math.round(barRect.width));
      const barHeight = Math.max(DEFAULT_HEIGHT, Math.round(barRect.height));
      const tabsWidth = zoneRect ? Math.max(80, Math.round(zoneRect.width)) : barWidth;
      const tabsLeft = zoneRect ? Math.round(zoneRect.left - barRect.left) : 0;

      setMetrics((prev) =>
        prev.barWidth === barWidth &&
        prev.barHeight === barHeight &&
        prev.tabsLeft === tabsLeft &&
        prev.tabsWidth === tabsWidth
          ? prev
          : { barWidth, barHeight, tabsLeft, tabsWidth }
      );
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(barEl);
      if (zoneEl) observer.observe(zoneEl);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [search, count, isRtl]);

  const safeCount = Math.max(1, count);
  const slotWidth = metrics.tabsWidth / safeCount;
  const localTargetX = isRtl
    ? ((safeCount - 1 - activeIndex + 0.5) / safeCount) * metrics.tabsWidth
    : ((activeIndex + 0.5) / safeCount) * metrics.tabsWidth;
  const targetX = metrics.tabsLeft + localTargetX;

  // Generously proportioned wide oval pill that scales smoothly with available slot space
  const desiredPuckWidth = clamp(Math.round(slotWidth * 0.90), 96, 232);
  const desiredStraightHalf = Math.max(0, desiredPuckWidth / 2 - PUCK_RADIUS);
  const edgeClearance = Math.min(targetX - 10, metrics.barWidth - targetX - 10);
  const maxSafeStraightHalf = Math.max(0, edgeClearance - SHOULDER_DX);
  const targetStraightHalf = Math.min(desiredStraightHalf, maxSafeStraightHalf);
  const targetPuckWidth = Math.round((targetStraightHalf + PUCK_RADIUS) * 2);
  const showLabelInsidePill = targetPuckWidth >= 90;

  // Proportional typographic & icon scaling tied directly to pill width
  const scaleT = clamp((targetPuckWidth - 104) / 118, 0, 1);
  const pillFontPx = Number((12 + scaleT * 3.5).toFixed(2)); // 12px → 15.5px
  const pillIconPx = Number((16.5 + scaleT * 4.5).toFixed(2)); // 16.5px → 21px
  const pillGapPx = Number((6 + scaleT * 3.5).toFixed(2)); // 6px → 9.5px
  const pillPadXPx = Number((10 + scaleT * 6).toFixed(2)); // 10px → 16px

  useEffect(() => {
    const applyState = (cx: number, sh: number) => {
      animatedStateRef.current = { cx, sh };
      const puckW = (sh + PUCK_RADIUS) * 2;
      if (fillPathRef.current) {
        fillPathRef.current.setAttribute(
          'd',
          buildBarFillPath(metrics.barWidth, metrics.barHeight, cx, sh)
        );
      }
      if (rimPathRef.current) {
        rimPathRef.current.setAttribute(
          'd',
          buildBottomRimPath(metrics.barWidth, metrics.barHeight, cx, sh)
        );
      }
      if (puckRef.current) {
        puckRef.current.style.width = `${puckW.toFixed(2)}px`;
        puckRef.current.style.transform = `translate3d(${(cx - puckW / 2).toFixed(2)}px, 0, 0)`;
      }
    };

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const startState = animatedStateRef.current;
    if (
      startState === null ||
      prefersReducedMotion ||
      (Math.abs(targetX - startState.cx) < 0.5 &&
        Math.abs(targetStraightHalf - startState.sh) < 0.5)
    ) {
      applyState(targetX, targetStraightHalf);
      return;
    }

    const duration = 260;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = easeOutBackSoft(progress);
      const currentX = startState.cx + (targetX - startState.cx) * eased;
      const currentSh = Math.max(
        0,
        startState.sh + (targetStraightHalf - startState.sh) * progress
      );
      applyState(currentX, currentSh);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        applyState(targetX, targetStraightHalf);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [targetX, targetStraightHalf, metrics.barWidth, metrics.barHeight]);

  if (count === 0) return null;

  const initialX = animatedStateRef.current?.cx ?? targetX;
  const initialSh = animatedStateRef.current?.sh ?? targetStraightHalf;
  const initialPuckW = (initialSh + PUCK_RADIUS) * 2;
  const activeItem = items[activeIndex];
  const ActiveIcon = activeItem?.icon;

  return (
    <div className={`pb-[20px] ${maxWidthClass} ${className}`}>
      <div
        ref={barRef}
        className="relative w-full select-none"
        style={{ filter: 'drop-shadow(var(--tab-bar-shadow))' }}
      >
        {/* Background SVG pill with wide downward curved cradle */}
        <svg
          width={metrics.barWidth}
          height={metrics.barHeight}
          viewBox={`0 0 ${metrics.barWidth} ${metrics.barHeight}`}
          className="absolute inset-0 w-full h-full block overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                x="0"
                y="0"
                width={metrics.barWidth}
                height={metrics.barHeight}
                rx={PILL_RADIUS}
                ry={PILL_RADIUS}
              />
            </clipPath>
          </defs>

          <g clipPath={`url(#${clipId})`}>
            <path
              ref={fillPathRef}
              d={buildBarFillPath(metrics.barWidth, metrics.barHeight, initialX, initialSh)}
              fill="var(--tab-bar-bg)"
            />
            {/* Top & side outline */}
            <path
              d={`M 0.6 ${metrics.barHeight} L 0.6 ${PILL_RADIUS} A ${PILL_RADIUS - 0.6} ${PILL_RADIUS - 0.6} 0 0 1 ${PILL_RADIUS} 0.6 L ${metrics.barWidth - PILL_RADIUS} 0.6 A ${PILL_RADIUS - 0.6} ${PILL_RADIUS - 0.6} 0 0 1 ${metrics.barWidth - 0.6} ${PILL_RADIUS} L ${metrics.barWidth - 0.6} ${metrics.barHeight}`}
              fill="none"
              stroke="var(--tab-bar-border)"
              strokeWidth="1"
            />
            {/* Bottom rim with wide curved cradle */}
            <path
              ref={rimPathRef}
              d={buildBottomRimPath(metrics.barWidth, metrics.barHeight, initialX, initialSh)}
              fill="none"
              stroke="var(--tab-bar-border)"
              strokeWidth="1.25"
            />
          </g>
        </svg>

        {/* Downward protruding wide curved oval pill with proportionally scaled Icon + Label + Count */}
        <div
          ref={puckRef}
          aria-hidden="true"
          className="absolute left-0 rounded-full flex items-center justify-center pointer-events-none will-change-transform z-10"
          style={{
            bottom: `${PUCK_BOTTOM_OFFSET}px`,
            width: `${initialPuckW.toFixed(2)}px`,
            height: `${PUCK_HEIGHT}px`,
            gap: `${pillGapPx}px`,
            paddingInline: `${pillPadXPx}px`,
            transform: `translate3d(${(initialX - initialPuckW / 2).toFixed(2)}px, 0, 0)`,
            backgroundColor: 'var(--tab-active-bg)',
            boxShadow: 'var(--tab-active-glow)',
          }}
        >
          {ActiveIcon && (
            <ActiveIcon
              className="shrink-0 transition-transform duration-200"
              style={{
                color: 'var(--tab-active-icon)',
                width: `${pillIconPx}px`,
                height: `${pillIconPx}px`,
              }}
              strokeWidth={2.4}
            />
          )}
          {showLabelInsidePill && activeItem && (
            <span
              className="font-extrabold leading-none whitespace-nowrap truncate"
              style={{
                color: 'var(--tab-active-pill-text)',
                fontSize: `${pillFontPx}px`,
              }}
            >
              {activeItem.label}
              {activeItem.count !== undefined && (
                <span className="tabular-nums ms-1">({activeItem.count})</span>
              )}
            </span>
          )}
        </div>

        {/* Bar Content: Tabs Zone + Optional Embedded White Search Box */}
        <div className="relative z-[2] flex flex-col-reverse md:flex-row md:items-stretch">
          {/* Tabs Zone */}
          <div
            ref={tabsZoneRef}
            role="tablist"
            aria-label={ariaLabel || (lang === 'ar' ? 'التبويبات' : 'Tabs')}
            className="flex-1 min-w-0 grid items-stretch px-1.5"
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
                  className={`relative h-[64px] flex flex-col items-center px-0.5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-xl ${
                    active
                      ? 'justify-start pt-2 cursor-pointer'
                      : disabled
                        ? 'justify-center py-2 cursor-not-allowed'
                        : 'justify-center py-2 cursor-pointer active:scale-[0.96]'
                  }`}
                >
                  {active ? (
                    showLabelInsidePill ? (
                      <span className="sr-only">
                        {item.label}
                        {item.count !== undefined ? ` (${item.count})` : ''}
                      </span>
                    ) : (
                      <span
                        className="text-[11px] font-bold leading-tight whitespace-nowrap truncate max-w-full px-1"
                        style={{ color: 'var(--tab-active-text)' }}
                      >
                        {item.label}
                        {item.count !== undefined && (
                          <span className="tabular-nums opacity-90 ms-0.5">({item.count})</span>
                        )}
                      </span>
                    )
                  ) : (
                    <span
                      className={`w-full h-full rounded-xl px-1.5 flex flex-col items-center justify-center gap-1 transition-colors border ${
                        disabled
                          ? 'border-dashed border-white/15 bg-white/[0.03]'
                          : 'border-white/18 bg-white/[0.08] hover:bg-white/[0.15]'
                      }`}
                    >
                      <Icon
                        className="w-[15px] h-[15px] shrink-0"
                        strokeWidth={1.9}
                        style={{
                          color: disabled ? 'var(--tab-disabled-text)' : 'var(--tab-inactive-text)',
                        }}
                      />
                      <span
                        className="text-[11px] sm:text-xs font-medium leading-none whitespace-nowrap truncate max-w-full"
                        style={{
                          color: disabled ? 'var(--tab-disabled-text)' : 'var(--tab-inactive-text)',
                        }}
                      >
                        {item.label}
                        {item.count !== undefined && (
                          <span className="tabular-nums opacity-85 ms-0.5">({item.count})</span>
                        )}
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Embedded White Search Box at the end of the bar */}
          {search && (
            <div className="px-2.5 pt-2.5 pb-1.5 md:py-2.5 md:pe-2.5 md:ps-1.5 md:w-[245px] lg:w-[285px] xl:w-[320px] shrink-0 flex items-center border-b md:border-b-0 md:border-s border-white/12">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="search"
                  value={search.value}
                  onChange={(e) => search.onChange(e.target.value)}
                  placeholder={search.placeholder}
                  aria-label={search.ariaLabel || search.placeholder}
                  className="w-full h-[42px] ps-9 pe-8 rounded-xl bg-white text-[#0E1A2B] placeholder:text-slate-400 text-xs sm:text-sm font-medium border border-white/60 shadow-xs focus:outline-none focus:ring-2 focus:ring-white/75"
                />
                {search.value && (
                  <button
                    type="button"
                    onClick={() => search.onChange('')}
                    aria-label={lang === 'ar' ? 'مسح البحث' : 'Clear search'}
                    className="absolute top-1/2 -translate-y-1/2 end-2 w-5 h-5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 inline-flex items-center justify-center transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

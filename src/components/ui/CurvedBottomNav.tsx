import type { LucideIcon } from 'lucide-react';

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
}

/**
 * Floating navy pill bottom navigation bar modeled directly after the 4B Figma screenshot:
 * Whichever tab is ACTIVE smoothly lifts above the bar inside a floating white circular puck
 * with a crisp orange icon and subtle luminous glow, cradled by a smooth concave curved wave.
 */
export function CurvedBottomNav({
  items,
  activeId,
  onSelect,
  className = '',
}: CurvedBottomNavProps) {
  const count = items.length;
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeId)
  );

  // Use explicit RTL slot coordinate math: index 0 is on the RIGHT (high X), index N-1 on the LEFT (low X)
  const slotWidthPct = 100 / count;
  // Center X of the active slot in a 0..1000 coordinate system matching RTL layout
  const notchCenterX = (count - 1 - activeIndex + 0.5) * (1000 / count);
  const notchHalf = count >= 4 ? 88 : 108;
  const notchDepth = 40;

  return (
    <nav
      aria-label="التنقل السفلي"
      className={`fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none px-3 pb-safe ${className}`}
    >
      <div
        className="pointer-events-auto relative w-full max-w-[460px] mb-1.5 select-none"
        style={{ filter: 'drop-shadow(var(--nav-bar-shadow))' }}
      >
        {/* Background floating pill with dynamic curved dip over the active tab */}
        <div
          className="relative h-[68px] w-full rounded-[34px] overflow-hidden"
          style={{ border: '1px solid var(--nav-bar-border)' }}
        >
          <svg
            viewBox="0 0 1000 68"
            preserveAspectRatio="none"
            className="w-full h-full block"
            aria-hidden="true"
          >
            <path
              d={[
                `M 0 34`,
                `Q 0 0 34 0`,
                `L ${Math.max(34, notchCenterX - notchHalf)} 0`,
                `C ${notchCenterX - notchHalf * 0.52} 0, ${notchCenterX - notchHalf * 0.42} ${notchDepth}, ${notchCenterX} ${notchDepth}`,
                `C ${notchCenterX + notchHalf * 0.42} ${notchDepth}, ${notchCenterX + notchHalf * 0.52} 0, ${Math.min(966, notchCenterX + notchHalf)} 0`,
                `L 966 0`,
                `Q 1000 0 1000 34`,
                `Q 1000 68 966 68`,
                `L 34 68`,
                `Q 0 68 0 34`,
                `Z`,
              ].join(' ')}
              fill="var(--nav-bar-bg)"
              className="transition-[d] duration-300 ease-[cubic-bezier(0.34,1.25,0.64,1)]"
            />
          </svg>
        </div>

        {/* Floating white circular active puck with orange icon & soft glow */}
        <div
          aria-hidden="true"
          className="absolute -top-[22px] w-[54px] h-[54px] rounded-full flex items-center justify-center pointer-events-none transition-[right] duration-300 ease-[cubic-bezier(0.34,1.35,0.64,1)]"
          style={{
            right: `calc(${(activeIndex + 0.5) * slotWidthPct}% - 27px)`,
            backgroundColor: 'var(--nav-active-bg)',
            boxShadow: 'var(--nav-active-glow)',
          }}
        >
          {(() => {
            const ActiveIcon = items[activeIndex]?.icon;
            return ActiveIcon ? (
              <ActiveIcon
                className="w-6 h-6 transition-transform duration-200"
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
                className="relative h-[68px] flex flex-col items-center justify-end pb-2.5 px-1 active:scale-[0.94] transition-transform focus:outline-none"
                aria-current={active ? 'page' : undefined}
              >
                {!active && (
                  <span
                    className="relative mb-1 transition-opacity"
                    style={{ color: 'var(--nav-label-inactive)' }}
                  >
                    <Icon className="w-[21px] h-[21px]" strokeWidth={1.85} />
                    {item.badgeCount !== undefined && item.badgeCount > 0 && (
                      <span
                        className="absolute -top-1.5 -start-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold leading-none inline-flex items-center justify-center tabular-nums shadow"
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
                  className={`text-[11px] leading-none whitespace-nowrap transition-colors ${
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

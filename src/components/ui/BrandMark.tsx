import { useState } from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/4B_2b153a4a.png`;

export function BrandMark({ size = 'md', className = '' }: BrandMarkProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-10 h-10 rounded-xl'
      : size === 'lg'
        ? 'w-24 h-24 rounded-3xl'
        : size === 'xl'
          ? 'w-28 h-28 rounded-3xl'
          : 'w-14 h-14 rounded-2xl';

  const imgScale = size === 'sm' ? 'scale-[1.45]' : 'scale-[1.35]';

  if (failed) {
    return (
      <div
        className={`${dims} inline-flex items-center justify-center bg-[#062F4A] dark:bg-[#07558B] text-white font-bold tracking-tight shrink-0 select-none ${className}`}
        aria-hidden="true"
      >
        <span dir="ltr" className="leading-none tabular-nums">
          4B
        </span>
      </div>
    );
  }

  return (
    <div
      className={`${dims} inline-flex items-center justify-center bg-white border border-slate-200/80 dark:border-white/15 overflow-hidden shrink-0 select-none ${className}`}
    >
      <img
        src={LOGO_SRC}
        alt="شعار تطبيق 4B"
        onError={() => setFailed(true)}
        className={`w-full h-full object-contain ${imgScale}`}
      />
    </div>
  );
}

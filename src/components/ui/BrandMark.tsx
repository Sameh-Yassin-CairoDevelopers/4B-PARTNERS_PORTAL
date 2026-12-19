import { useState } from 'react';
import { useI18n } from '../../lib/i18n.ts';

interface BrandMarkProps {
  size?: 'sm' | 'header' | 'md' | 'lg' | 'xl';
  className?: string;
}

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/4B_2b153a4a.png`;

export function BrandMark({ size = 'md', className = '' }: BrandMarkProps) {
  const { lang } = useI18n();
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-10 h-10 rounded-xl'
      : size === 'header'
        ? 'w-12 h-12 rounded-2xl'
        : size === 'lg'
          ? 'w-24 h-24 rounded-3xl'
          : size === 'xl'
            ? 'w-28 h-28 rounded-3xl'
            : 'w-14 h-14 rounded-2xl';

  const imgScale =
    size === 'header'
      ? 'scale-[1.88]'
      : size === 'sm'
        ? 'scale-[1.82]'
        : 'scale-[1.72]';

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
      className={`${dims} inline-flex items-center justify-center bg-white border border-slate-200/90 dark:border-white/15 shadow-xs overflow-hidden shrink-0 select-none ${className}`}
    >
      <img
        src={LOGO_SRC}
        alt={lang === 'en' ? '4B Logo' : 'شعار 4B'}
        onError={() => setFailed(true)}
        className={`w-full h-full object-contain ${imgScale}`}
      />
    </div>
  );
}

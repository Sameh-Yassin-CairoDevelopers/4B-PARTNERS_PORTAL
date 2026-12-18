interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMark({ size = 'md' }: BrandMarkProps) {
  const dims =
    size === 'sm' ? 'w-9 h-9 text-sm rounded-lg' : size === 'lg' ? 'w-12 h-12 text-lg rounded-xl' : 'w-10 h-10 text-base rounded-lg';

  return (
    <div
      className={`${dims} inline-flex items-center justify-center bg-[#062F4A] dark:bg-[#07558B] text-white font-bold tracking-tight shrink-0 select-none`}
      aria-hidden="true"
    >
      <span dir="ltr" className="leading-none tabular-nums">
        4B
      </span>
    </div>
  );
}

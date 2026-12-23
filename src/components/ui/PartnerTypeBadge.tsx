import {
  Briefcase,
  Car,
  Code2,
  CreditCard,
  MapPin,
  Users,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n.ts';
import { AD_PARTNER_TYPE_LABELS, type AdPartnerType } from '../../types/portal.ts';

const PARTNER_TYPE_ICONS: Record<AdPartnerType, LucideIcon> = {
  rider_acquisition: Zap,
  captain_services: Wrench,
  vehicles: Car,
  venues: MapPin,
  corporate: Briefcase,
  payments: CreditCard,
  technology: Code2,
  community: Users,
};

interface PartnerTypeBadgeProps {
  type: AdPartnerType;
  className?: string;
}

export function PartnerTypeBadge({ type, className = '' }: PartnerTypeBadgeProps) {
  const { lang } = useI18n();
  const Icon = PARTNER_TYPE_ICONS[type] ?? Briefcase;
  const label = AD_PARTNER_TYPE_LABELS[type]?.[lang] ?? type;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold border whitespace-nowrap ${className}`}
      style={{
        backgroundColor: `color-mix(in srgb, var(--cat-${type}-base) 14%, var(--app-surface))`,
        borderColor: `color-mix(in srgb, var(--cat-${type}-base) 30%, transparent)`,
        color: `var(--cat-${type}-text)`,
      }}
    >
      <Icon className="w-3 h-3 shrink-0" strokeWidth={2.2} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

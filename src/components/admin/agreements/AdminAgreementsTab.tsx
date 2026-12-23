import {
  CalendarClock,
  CheckCircle2,
  Eye,
  FileSignature,
  Layers,
  PhoneCall,
  Plus,
  QrCode,
  Ticket,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CurvedTabBar } from '../../ui/CurvedTabBar.tsx';
import { PartnerTypeBadge } from '../../ui/PartnerTypeBadge.tsx';
import { useI18n } from '../../../lib/i18n.ts';
import {
  AD_PARTNER_TYPES,
  AD_PARTNER_TYPE_LABELS,
  AGREEMENT_KIND_LABELS,
  AGREEMENT_STATUS_LABELS,
  type AdPartnerType,
  type AdvertisingPartner,
  type AgreementFollowup,
  type AgreementStatus,
  type AgreementUsageReport,
  type PartnerAgreement,
  type UserPermissions,
  type UserRole,
} from '../../../types/portal.ts';
import { AgreementDetailSheet } from './AgreementDetailSheet.tsx';
import { AgreementFormSheet } from './AgreementFormSheet.tsx';

interface AdminAgreementsTabProps {
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  perms: UserPermissions;
  isSuperAdmin: boolean;
  adPartners: AdvertisingPartner[];
  agreements: PartnerAgreement[];
  reports: AgreementUsageReport[];
  followups: AgreementFollowup[];
  onDataChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function getCairoTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function diffDaysFromToday(dateIso: string): number {
  const today = new Date(`${getCairoTodayIso()}T12:00:00Z`).getTime();
  const target = new Date(`${dateIso}T12:00:00Z`).getTime();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function AdminAgreementsTab({
  actorId,
  actorName,
  actorRole,
  perms,
  isSuperAdmin,
  adPartners,
  agreements,
  reports,
  followups,
  onDataChanged,
  onNotify,
}: AdminAgreementsTabProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  const canCreate = isSuperAdmin || perms.can_create_agreements;
  const canEdit = isSuperAdmin || perms.can_edit_agreements;
  const canChangeStatus = isSuperAdmin || perms.can_change_agreement_status;
  const canDeleteDraft = isSuperAdmin || perms.can_delete_agreements;
  const canViewReports = isSuperAdmin || perms.can_view_usage_reports || perms.can_add_usage_reports || perms.can_delete_last_report;
  const canAddReports = isSuperAdmin || perms.can_add_usage_reports;
  const canDeleteLastReport = isSuperAdmin || perms.can_delete_last_report;
  const canViewFollowups = isSuperAdmin || perms.can_view_contract_followups || perms.can_edit_contract_followups;
  const canEditFollowups = isSuperAdmin || perms.can_edit_contract_followups;

  const [statusFilter, setStatusFilter] = useState<'all' | AgreementStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | AdPartnerType>('all');
  const [query, setQuery] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PartnerAgreement | null>(null);

  const partnerMap = useMemo(() => {
    const m = new Map<string, AdvertisingPartner>();
    for (const p of adPartners) m.set(p.id, p);
    return m;
  }, [adPartners]);

  const reportsByAgr = useMemo(() => {
    const m = new Map<string, AgreementUsageReport[]>();
    for (const r of reports) {
      const list = m.get(r.agreement_id) ?? [];
      list.push(r);
      m.set(r.agreement_id, list);
    }
    for (const list of m.values()) {
      list.sort((a, b) => b.reported_on.localeCompare(a.reported_on));
    }
    return m;
  }, [reports]);

  const followupMap = useMemo(() => {
    const m = new Map<string, AgreementFollowup>();
    for (const f of followups) m.set(f.agreement_id, f);
    return m;
  }, [followups]);

  const needsCallItems = useMemo(() => {
    if (!canViewFollowups) return [];
    const today = getCairoTodayIso();
    return agreements
      .filter((a) => {
        const f = followupMap.get(a.id);
        return f?.next_followup_on && f.next_followup_on <= today;
      })
      .sort((a, b) => {
        const da = followupMap.get(a.id)?.next_followup_on ?? '';
        const db = followupMap.get(b.id)?.next_followup_on ?? '';
        return da.localeCompare(db);
      });
  }, [agreements, followupMap, canViewFollowups]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return agreements.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      const p = partnerMap.get(a.ad_partner_id);
      if (typeFilter !== 'all' && p?.partner_type !== typeFilter) return false;
      if (q) {
        const hay = `${a.agreement_code} ${a.title} ${p?.name_ar ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [agreements, statusFilter, typeFilter, query, partnerMap]);

  const counts = useMemo(
    () => ({
      all: agreements.length,
      draft: agreements.filter((a) => a.status === 'draft').length,
      active: agreements.filter((a) => a.status === 'active').length,
      closed: agreements.filter((a) => a.status === 'closed').length,
    }),
    [agreements]
  );

  const selectedAgreement = selectedId ? agreements.find((a) => a.id === selectedId) ?? null : null;

  return (
    <div className="space-y-4">
      {/* Urgent follow-up strip ("محتاج مكالمة") */}
      {canViewFollowups && needsCallItems.length > 0 && (
        <div
          className="rounded-2xl p-3.5 border space-y-2.5"
          style={{
            backgroundColor: 'var(--app-danger-soft)',
            borderColor: 'var(--app-danger-border)',
          }}
        >
          <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--app-danger-text)' }}>
            <PhoneCall className="w-4 h-4 shrink-0" />
            <span>
              {isEn
                ? `Needs Call Today / Overdue (${needsCallItems.length})`
                : `محتاج مكالمة اليوم أو متأخر (${needsCallItems.length})`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {needsCallItems.map((a) => {
              const p = partnerMap.get(a.ad_partner_id);
              const date = followupMap.get(a.id)?.next_followup_on ?? '';
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-transform active:scale-[0.97]"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    borderColor: 'var(--app-danger-border)',
                    color: 'var(--app-heading)',
                  }}
                >
                  <span>{p?.name_ar ?? a.title}</span>
                  <span className="tabular-nums text-[11px]" style={{ color: 'var(--app-danger-text)' }}>
                    ({date})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Header row with CurvedTabBar + embedded search + New Agreement CTA */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="flex-1 min-w-0">
          <CurvedTabBar
            ariaLabel={isEn ? 'Filter agreements by status' : 'تصفية الاتفاقات حسب الحالة'}
            items={[
              { id: 'all', label: isEn ? 'All' : 'الكل', icon: Layers, count: counts.all },
              { id: 'draft', label: isEn ? 'Draft' : 'مسودة', icon: FileSignature, count: counts.draft },
              { id: 'active', label: isEn ? 'Active' : 'نشط', icon: CheckCircle2, count: counts.active },
              { id: 'closed', label: isEn ? 'Closed' : 'مغلق', icon: CalendarClock, count: counts.closed },
            ]}
            activeId={statusFilter}
            onSelect={(id) => setStatusFilter(id as 'all' | AgreementStatus)}
            search={{
              value: query,
              onChange: setQuery,
              placeholder: isEn
                ? 'Search code, title, or partner...'
                : 'ابحث بالكود أو العنوان أو الشريك...',
            }}
          />
        </div>

        {canCreate && (
          <button
            type="button"
            disabled={adPartners.length === 0}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="shrink-0 min-h-[46px] px-5 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 btn-glow disabled:opacity-50"
            style={{
              backgroundColor: 'var(--app-primary)',
              color: 'var(--app-text-on-accent)',
            }}
          >
            <Plus className="w-4 h-4" />
            {isEn ? 'New Agreement' : 'اتفاق جديد'}
          </button>
        )}
      </div>

      {/* Partner type filter chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setTypeFilter('all')}
          className="shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors"
          style={
            typeFilter === 'all'
              ? {
                  backgroundColor: 'var(--app-primary)',
                  borderColor: 'var(--app-primary)',
                  color: 'var(--app-text-on-accent)',
                }
              : {
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                  color: 'var(--app-muted)',
                }
          }
        >
          {isEn ? 'All Types' : 'كل الأنواع'}
        </button>
        {AD_PARTNER_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className="shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors"
            style={
              typeFilter === t
                ? {
                    backgroundColor: 'var(--app-primary)',
                    borderColor: 'var(--app-primary)',
                    color: 'var(--app-text-on-accent)',
                  }
                : {
                    backgroundColor: 'var(--app-surface)',
                    borderColor: 'var(--app-border)',
                    color: 'var(--app-muted)',
                  }
            }
          >
            {AD_PARTNER_TYPE_LABELS[t][lang]}
          </button>
        ))}
      </div>

      {/* Agreement Cards */}
      {filtered.length === 0 ? (
        <div
          className="app-card rounded-2xl p-8 text-center space-y-2"
          style={{ color: 'var(--app-muted)' }}
        >
          <FileSignature className="w-8 h-8 mx-auto opacity-60" />
          <p className="text-sm font-bold" style={{ color: 'var(--app-heading)' }}>
            {isEn ? 'No agreements match your filter.' : 'لا توجد اتفاقات مطابقة حالياً.'}
          </p>
          {canCreate && agreements.length === 0 && (
            <p className="text-xs">
              {isEn
                ? 'Start by creating your first agreement for Kazyon, Ocean Foods, or Raneen.'
                : 'ابدأ بإضافة أول اتفاق لشركائك (كازيون، أوشن فودز، أو رنين).'}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => {
            const partner = partnerMap.get(a.ad_partner_id);
            const agrReports = reportsByAgr.get(a.id) ?? [];
            const used = agrReports[0]?.used_count ?? 0;
            const total = a.coupons_total ?? 0;
            const pct = a.kind === 'coupons' && total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
            const fu = canViewFollowups ? followupMap.get(a.id) : undefined;
            const fuDays = fu?.next_followup_on ? diffDaysFromToday(fu.next_followup_on) : null;

            const r = 19;
            const circ = 2 * Math.PI * r;
            const offset = circ * (1 - pct / 100);

            const fuStyle =
              fuDays == null
                ? null
                : fuDays < 0
                  ? { bg: 'var(--app-danger-soft)', border: 'var(--app-danger-border)', text: 'var(--app-danger-text)' }
                  : fuDays <= 3
                    ? { bg: 'var(--app-warning-soft)', border: 'var(--app-warning-border)', text: 'var(--app-warning-text)' }
                    : { bg: 'var(--app-success-soft)', border: 'var(--app-success-border)', text: 'var(--app-success-text)' };

            const eyeTone =
              a.status === 'active'
                ? 'eye-arch-approved'
                : a.status === 'closed'
                  ? 'eye-arch-rejected'
                  : 'eye-arch-pending';

            const KindIcon = a.kind === 'coupons' ? Ticket : a.kind === 'barcode' ? QrCode : FileSignature;

            return (
              <div
                key={a.id}
                onClick={() => setSelectedId(a.id)}
                className="group app-card row-card-interactive rounded-2xl border-t-[3px] flex items-stretch cursor-pointer"
                style={
                  partner
                    ? { borderTopColor: `var(--cat-${partner.partner_type}-base)` }
                    : undefined
                }
              >
                <div className="flex-1 min-w-0 p-4 flex items-center gap-3.5">
                  {a.kind === 'coupons' ? (
                    <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--app-border)" strokeWidth="4.5" />
                        <circle
                          cx="24"
                          cy="24"
                          r={r}
                          fill="none"
                          stroke="var(--app-primary)"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={offset}
                        />
                      </svg>
                      <span className="absolute text-[11px] font-extrabold tabular-nums" style={{ color: 'var(--app-heading)' }}>
                        {pct}%
                      </span>
                    </div>
                  ) : (
                    <div
                      className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center"
                      style={{ backgroundColor: 'var(--app-primary-soft)', color: 'var(--app-primary)' }}
                    >
                      <KindIcon className="w-5 h-5" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap text-[11px]">
                      <span className="font-bold tabular-nums" style={{ color: 'var(--app-primary)' }}>
                        {a.agreement_code}
                      </span>
                      <span style={{ color: 'var(--app-muted-2)' }}>·</span>
                      <span className="font-semibold truncate" style={{ color: 'var(--app-muted)' }}>
                        {partner?.name_ar ?? '—'}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-md font-bold"
                        style={{
                          backgroundColor: 'var(--app-surface-2)',
                          color: 'var(--app-heading)',
                        }}
                      >
                        {AGREEMENT_STATUS_LABELS[a.status][lang]}
                      </span>
                      {partner && <PartnerTypeBadge type={partner.partner_type} className="text-[11px]" />}
                    </div>

                    <div className="text-sm font-extrabold truncate" style={{ color: 'var(--app-heading)' }}>
                      {a.title}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span style={{ color: 'var(--app-muted)' }}>
                        {AGREEMENT_KIND_LABELS[a.kind][lang]}
                      </span>
                      {a.kind === 'coupons' && canViewReports && (
                        <span className="tabular-nums font-semibold" style={{ color: 'var(--app-heading)' }}>
                          · {used.toLocaleString('en-US')} / {total.toLocaleString('en-US')}
                        </span>
                      )}
                      {a.kind === 'barcode' && canViewReports && (
                        <span className="tabular-nums font-semibold" style={{ color: 'var(--app-heading)' }}>
                          · {used.toLocaleString('en-US')} {isEn ? 'uses' : 'استخدام'}
                        </span>
                      )}
                      {fu?.next_followup_on && fuStyle && (
                        <span
                          className="px-2 py-0.5 rounded-lg border text-[11px] font-bold tabular-nums inline-flex items-center gap-1"
                          style={{
                            backgroundColor: fuStyle.bg,
                            borderColor: fuStyle.border,
                            color: fuStyle.text,
                          }}
                        >
                          <PhoneCall className="w-3 h-3" />
                          {fu.next_followup_on}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className={`eye-arch-btn ${eyeTone} w-[76px] sm:w-[92px] shrink-0 flex flex-col items-center justify-center gap-1 rounded-s-[48%]`}
                >
                  <Eye className="w-4 h-4" />
                  <span className="text-[11px] font-bold">{isEn ? 'View' : 'عرض'}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AgreementDetailSheet
        open={Boolean(selectedAgreement)}
        agreement={selectedAgreement}
        partner={selectedAgreement ? partnerMap.get(selectedAgreement.ad_partner_id) ?? null : null}
        reports={selectedAgreement ? reportsByAgr.get(selectedAgreement.id) ?? [] : []}
        followup={selectedAgreement ? followupMap.get(selectedAgreement.id) ?? null : null}
        actorId={actorId}
        actorName={actorName}
        actorRole={actorRole}
        canEditAgreement={canEdit}
        canChangeStatus={canChangeStatus}
        canDeleteDraft={canDeleteDraft}
        canViewReports={canViewReports}
        canAddReports={canAddReports}
        canDeleteLastReport={canDeleteLastReport}
        canViewFollowups={canViewFollowups}
        canEditFollowups={canEditFollowups}
        onClose={() => setSelectedId(null)}
        onOpenEdit={(agr) => {
          setEditing(agr);
          setFormOpen(true);
        }}
        onChanged={onDataChanged}
        onNotify={onNotify}
      />

      <AgreementFormSheet
        open={formOpen}
        editing={editing}
        hasReports={editing ? (reportsByAgr.get(editing.id)?.length ?? 0) > 0 : false}
        adPartners={adPartners}
        actorId={actorId}
        actorName={actorName}
        actorRole={actorRole}
        canEditDetails={canEdit}
        canChangeStatus={canChangeStatus}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={async () => {
          await onDataChanged();
        }}
        onNotify={onNotify}
      />
    </div>
  );
}

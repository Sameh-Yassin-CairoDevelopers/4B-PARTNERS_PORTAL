import { AlertTriangle, Lock, Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BottomSheet } from '../../ui/BottomSheet.tsx';
import { useI18n } from '../../../lib/i18n.ts';
import { portalService } from '../../../lib/portalService.ts';
import { logActivity } from '../../../lib/activityLog.ts';
import {
  AD_PARTNER_TYPE_LABELS,
  AGREEMENT_KINDS,
  AGREEMENT_KIND_LABELS,
  AGREEMENT_STATUSES,
  AGREEMENT_STATUS_LABELS,
  FOUR_WINNERS_TEMPLATE_AR,
  FOUR_WINNERS_TEMPLATE_EN,
  type AdvertisingPartner,
  type AgreementKind,
  type AgreementStatus,
  type PartnerAgreement,
  type UserRole,
} from '../../../types/portal.ts';

interface AgreementFormSheetProps {
  open: boolean;
  editing: PartnerAgreement | null;
  hasReports: boolean;
  adPartners: AdvertisingPartner[];
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  canEditDetails: boolean;
  canChangeStatus: boolean;
  onClose: () => void;
  onSaved: (agreement: PartnerAgreement) => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type FeeMode = 'amount' | 'percent';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function AgreementFormSheet({
  open,
  editing,
  hasReports,
  adPartners,
  actorId,
  actorName,
  actorRole,
  canEditDetails,
  canChangeStatus,
  onClose,
  onSaved,
  onNotify,
}: AgreementFormSheetProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  const [adPartnerId, setAdPartnerId] = useState('');
  const [kind, setKind] = useState<AgreementKind>('coupons');
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<AgreementStatus>('draft');
  const [signedOn, setSignedOn] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [feeMode, setFeeMode] = useState<FeeMode>('amount');
  const [feeAmount, setFeeAmount] = useState('');
  const [feePercent, setFeePercent] = useState('');
  const [couponValue, setCouponValue] = useState('');
  const [couponsTotal, setCouponsTotal] = useState('');
  const [termsNotes, setTermsNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setAdPartnerId(editing.ad_partner_id);
      setKind(editing.kind);
      setTitle(editing.title);
      setStatus(editing.status);
      setSignedOn(editing.signed_on ?? '');
      setPaidAmount(editing.paid_amount != null ? String(editing.paid_amount) : '');
      setFeeMode('amount');
      setFeeAmount(editing.operating_fee != null ? String(editing.operating_fee) : '');
      if (editing.paid_amount && editing.paid_amount > 0 && editing.operating_fee != null) {
        setFeePercent(String(round2((editing.operating_fee / editing.paid_amount) * 100)));
      } else {
        setFeePercent('');
      }
      setCouponValue(editing.coupon_value != null ? String(editing.coupon_value) : '');
      setCouponsTotal(editing.coupons_total != null ? String(editing.coupons_total) : '');
      setTermsNotes(editing.terms_notes ?? '');
    } else {
      setAdPartnerId(adPartners[0]?.id ?? '');
      setKind('coupons');
      setTitle('');
      setStatus('draft');
      setSignedOn('');
      setPaidAmount('');
      setFeeMode('percent');
      setFeeAmount('');
      setFeePercent('10');
      setCouponValue('');
      setCouponsTotal('');
      setTermsNotes(isEn ? FOUR_WINNERS_TEMPLATE_EN : FOUR_WINNERS_TEMPLATE_AR);
    }
  }, [open, editing, adPartners, isEn]);

  const paidNum = Number(paidAmount) || 0;
  const computedFee = useMemo(() => {
    if (feeMode === 'percent') {
      const pct = Number(feePercent);
      if (!Number.isFinite(pct) || pct < 0) return NaN;
      return round2((paidNum * pct) / 100);
    }
    const amt = Number(feeAmount);
    if (!Number.isFinite(amt) || amt < 0) return NaN;
    return round2(amt);
  }, [feeMode, feePercent, feeAmount, paidNum]);

  const valueNum = Number(couponValue) || 0;
  const totalNum = Number(couponsTotal) || 0;

  const mismatchWarning = useMemo(() => {
    if (kind !== 'coupons') return null;
    if (paidNum <= 0 || !Number.isFinite(computedFee) || valueNum <= 0 || totalNum <= 0) {
      return null;
    }
    const expected = (paidNum - computedFee) / valueNum;
    if (Math.abs(expected - totalNum) > 0.001) {
      const formatted = Number.isInteger(expected)
        ? String(expected)
        : expected.toFixed(2);
      return isEn
        ? `Heads up: (Paid − Fee) ÷ Value = ${formatted}, which differs from Total (${totalNum}). You can still save.`
        : `تنبيه غير مانع: (المدفوع − رسم التشغيل) ÷ قيمة الكوبون = ${formatted}، وهو يختلف عن العدد المدخل (${totalNum}). يمكنك الحفظ إن كان ذلك مقصوداً.`;
    }
    return null;
  }, [kind, paidNum, computedFee, valueNum, totalNum, isEn]);

  const fieldsLockedByReports = Boolean(editing && hasReports);
  const disableDetails = Boolean(editing && !canEditDetails);
  const disableStatus = editing ? !canChangeStatus : !canChangeStatus;

  const handleSwitchFeeMode = (nextMode: FeeMode) => {
    if (nextMode === feeMode) return;
    if (nextMode === 'percent') {
      if (paidNum > 0 && Number.isFinite(Number(feeAmount)) && feeAmount !== '') {
        setFeePercent(String(round2((Number(feeAmount) / paidNum) * 100)));
      }
    } else {
      if (Number.isFinite(computedFee) && paidNum > 0) {
        setFeeAmount(String(computedFee));
      }
    }
    setFeeMode(nextMode);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adPartnerId) {
      onNotify('error', isEn ? 'Select a partner first' : 'اختر الشريك أولاً');
      return;
    }
    if (!title.trim()) {
      onNotify('error', isEn ? 'Enter agreement title' : 'أدخل عنوان الاتفاق');
      return;
    }
    if (status !== 'draft' && !signedOn) {
      onNotify(
        'error',
        isEn ? 'Signature date is required when active or closed' : 'تاريخ التوقيع إلزامي عند تفعيل أو إغلاق الاتفاق'
      );
      return;
    }

    const isCoupons = kind === 'coupons';
    if (isCoupons) {
      if (paidNum <= 0 || !Number.isFinite(computedFee) || computedFee < 0 || computedFee > paidNum) {
        onNotify(
          'error',
          isEn ? 'Paid amount must be > 0 and fee <= paid amount' : 'المدفوع يجب أن يكون أكبر من 0 ورسم التشغيل لا يتجاوز المدفوع'
        );
        return;
      }
      if (valueNum <= 0 || totalNum <= 0 || !Number.isInteger(totalNum)) {
        onNotify(
          'error',
          isEn ? 'Coupon value must be > 0 and total a positive integer' : 'قيمة الكوبون يجب أن تكون أكبر من 0 والعدد رقماً صحيحاً موجباً'
        );
        return;
      }
    }

    setSaving(true);
    try {
      let saved: PartnerAgreement;
      if (editing && !canEditDetails && canChangeStatus) {
        saved = await portalService.updateAgreementStatus(editing.id, status, signedOn || null);
      } else {
        saved = await portalService.saveAgreement(
          {
            id: editing?.id,
            ad_partner_id: adPartnerId,
            kind,
            title: title.trim(),
            status,
            signed_on: signedOn || null,
            paid_amount: isCoupons ? round2(paidNum) : null,
            operating_fee: isCoupons ? computedFee : null,
            coupon_value: isCoupons ? round2(valueNum) : null,
            coupons_total: isCoupons ? Math.trunc(totalNum) : null,
            terms_notes: termsNotes.trim() || null,
          },
          { id: actorId, name: actorName }
        );
      }
      if (!portalService.isRemote) {
        logActivity({
          category: 'partners',
          action: 'agreement_saved',
          actor_name: actorName,
          actor_role: actorRole,
          summary: `${editing ? 'تحديث اتفاق' : 'إنشاء اتفاق جديد'}: ${saved.agreement_code} — ${saved.title}`,
          details: `الحالة: ${saved.status}`,
        });
      }
      onNotify(
        'success',
        isEn
          ? `Agreement ${saved.agreement_code} saved`
          : `تم حفظ الاتفاق ${saved.agreement_code} بنجاح`
      );
      await onSaved(saved);
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : isEn ? 'Save failed' : 'تعذر حفظ الاتفاق');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={
        editing
          ? isEn
            ? `Edit ${editing.agreement_code}`
            : `تعديل الاتفاق ${editing.agreement_code}`
          : isEn
            ? 'New Partner Agreement'
            : 'اتفاق شراكة جديد'
      }
      subtitle={
        editing
          ? isEn
            ? 'Tracking only — no payment processing inside portal'
            : 'للتتبّع والتوثيق فقط — بدون معالجة مالية'
          : isEn
            ? 'Code AGR-YYYY-NNNN will be generated automatically'
            : 'يُولَّد الكود AGR-YYYY-NNNN تلقائياً عند الحفظ'
      }
      maxWidthClass="sm:max-w-2xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl text-sm font-semibold border transition-colors"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
              color: 'var(--app-muted)',
            }}
          >
            {isEn ? 'Cancel' : 'إلغاء'}
          </button>
          <button
            type="submit"
            form="agreement-form"
            disabled={saving || (Boolean(editing) && !canEditDetails && !canChangeStatus)}
            className="min-h-[42px] px-5 rounded-xl text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50 btn-glow"
            style={{
              backgroundColor: 'var(--app-primary)',
              color: 'var(--app-text-on-accent)',
            }}
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {editing ? (isEn ? 'Save Changes' : 'حفظ التعديلات') : isEn ? 'Create Agreement' : 'إنشاء الاتفاق'}
          </button>
        </div>
      }
    >
      <form id="agreement-form" onSubmit={handleSubmit} className="space-y-4">
        {fieldsLockedByReports && (
          <div
            className="rounded-xl p-3 flex items-start gap-2.5 text-xs border"
            style={{
              backgroundColor: 'var(--app-warning-soft)',
              borderColor: 'var(--app-warning-border)',
              color: 'var(--app-warning-text)',
            }}
          >
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {isEn
                ? 'Usage reports exist for this agreement. Partner, agreement kind, coupon value, and total count are locked.'
                : 'توجد تقارير استهلاك مسجّلة على هذا الاتفاق؛ لذلك تم تجميد الشريك ونوع الاتفاق وقيمة وعدد الكوبونات لحماية البيانات.'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
              {isEn ? 'Partner *' : 'الشريك *'}
            </label>
            <select
              value={adPartnerId}
              onChange={(e) => setAdPartnerId(e.target.value)}
              disabled={disableDetails || fieldsLockedByReports}
              className="w-full min-h-[42px] px-3 rounded-xl app-input disabled:opacity-60"
              required
            >
              {adPartners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name_ar} — {AD_PARTNER_TYPE_LABELS[p.partner_type]?.[lang] ?? p.partner_type}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
              {isEn ? 'Agreement Kind *' : 'نوع الاتفاق *'}
            </label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as AgreementKind)}
              disabled={disableDetails || fieldsLockedByReports}
              className="w-full min-h-[42px] px-3 rounded-xl app-input disabled:opacity-60"
            >
              {AGREEMENT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {AGREEMENT_KIND_LABELS[k][lang]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
            {isEn ? 'Agreement Title *' : 'عنوان الاتفاق *'}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={disableDetails}
            placeholder={isEn ? 'e.g. Lambda Prepaid Coupon Campaign' : 'مثال: حملة كوبونات لامبادا المدفوعة مسبقاً'}
            className="w-full min-h-[42px] px-3 rounded-xl app-input disabled:opacity-60"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
              {isEn ? 'Status' : 'الحالة'}
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AgreementStatus)}
              disabled={disableStatus}
              className="w-full min-h-[42px] px-3 rounded-xl app-input disabled:opacity-60"
            >
              {AGREEMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {AGREEMENT_STATUS_LABELS[s][lang]}
                </option>
              ))}
            </select>
            {!canChangeStatus && (
              <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                {isEn
                  ? 'You do not have permission to change agreement status.'
                  : 'ليس لديك صلاحية تغيير حالة الاتفاق (مسودة / نشط / مغلق).'}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
              {isEn
                ? `Signature Date ${status !== 'draft' ? '*' : '(optional)'}`
                : `تاريخ التوقيع ${status !== 'draft' ? '*' : '(اختياري للمسودة)'}`}
            </label>
            <input
              type="date"
              value={signedOn}
              onChange={(e) => setSignedOn(e.target.value)}
              disabled={disableDetails && !canChangeStatus}
              required={status !== 'draft'}
              className="w-full min-h-[42px] px-3 rounded-xl app-input tabular-nums disabled:opacity-60"
            />
          </div>
        </div>

        {kind === 'coupons' && (
          <div
            className="rounded-2xl p-3.5 space-y-3 border"
            style={{
              backgroundColor: 'var(--app-surface-2)',
              borderColor: 'var(--app-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
                {isEn ? 'Coupon Financial Terms (Stored As Entered)' : 'بيانات الكوبونات (تُخزّن كما أدخلت)'}
              </span>

              <div
                className="inline-flex rounded-xl p-0.5 border text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <button
                  type="button"
                  disabled={disableDetails}
                  onClick={() => handleSwitchFeeMode('amount')}
                  className="px-2.5 py-1 rounded-lg transition-colors"
                  style={
                    feeMode === 'amount'
                      ? { backgroundColor: 'var(--app-primary)', color: 'var(--app-text-on-accent)' }
                      : { color: 'var(--app-muted)' }
                  }
                >
                  {isEn ? 'Fixed Amount' : 'مبلغ ثابت'}
                </button>
                <button
                  type="button"
                  disabled={disableDetails}
                  onClick={() => handleSwitchFeeMode('percent')}
                  className="px-2.5 py-1 rounded-lg transition-colors"
                  style={
                    feeMode === 'percent'
                      ? { backgroundColor: 'var(--app-primary)', color: 'var(--app-text-on-accent)' }
                      : { color: 'var(--app-muted)' }
                  }
                >
                  {isEn ? 'Percent %' : 'نسبة %'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--app-muted)' }}>
                  {isEn ? 'Paid Amount (EGP) *' : 'المبلغ المدفوع (ج.م) *'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  disabled={disableDetails}
                  placeholder="100000"
                  className="w-full min-h-[42px] px-3 rounded-xl app-input tabular-nums disabled:opacity-60"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--app-muted)' }}>
                  {feeMode === 'percent'
                    ? isEn
                      ? 'Operating Fee (%) *'
                      : 'رسم التشغيل (نسبة %) *'
                    : isEn
                      ? 'Operating Fee (EGP) *'
                      : 'رسم التشغيل (مبلغ ج.م) *'}
                </label>
                {feeMode === 'percent' ? (
                  <div className="space-y-1">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={feePercent}
                      onChange={(e) => setFeePercent(e.target.value)}
                      disabled={disableDetails}
                      placeholder="10"
                      className="w-full min-h-[42px] px-3 rounded-xl app-input tabular-nums disabled:opacity-60"
                      required
                    />
                    <p className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                      {isEn ? 'Calculated fee stored:' : 'المبلغ المحسوب الذي سيُخزَّن:'}{' '}
                      <strong style={{ color: 'var(--app-heading)' }}>
                        {Number.isFinite(computedFee) ? computedFee.toLocaleString('en-US') : '—'}
                      </strong>{' '}
                      {isEn ? 'EGP' : 'ج.م'}
                    </p>
                  </div>
                ) : (
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={feeAmount}
                    onChange={(e) => setFeeAmount(e.target.value)}
                    disabled={disableDetails}
                    placeholder="10000"
                    className="w-full min-h-[42px] px-3 rounded-xl app-input tabular-nums disabled:opacity-60"
                    required
                  />
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--app-muted)' }}>
                  {isEn ? 'Single Coupon Value (EGP) *' : 'قيمة الكوبون الواحد (ج.م) *'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={couponValue}
                  onChange={(e) => setCouponValue(e.target.value)}
                  disabled={disableDetails || fieldsLockedByReports}
                  placeholder="50"
                  className="w-full min-h-[42px] px-3 rounded-xl app-input tabular-nums disabled:opacity-60"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--app-muted)' }}>
                  {isEn ? 'Total Coupons Count *' : 'إجمالي عدد الكوبونات *'}
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={couponsTotal}
                  onChange={(e) => setCouponsTotal(e.target.value)}
                  disabled={disableDetails || fieldsLockedByReports}
                  placeholder="1800"
                  className="w-full min-h-[42px] px-3 rounded-xl app-input tabular-nums disabled:opacity-60"
                  required
                />
              </div>
            </div>

            {mismatchWarning && (
              <div
                className="rounded-xl p-2.5 flex items-start gap-2 text-xs border"
                style={{
                  backgroundColor: 'var(--app-warning-soft)',
                  borderColor: 'var(--app-warning-border)',
                  color: 'var(--app-warning-text)',
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{mismatchWarning}</span>
              </div>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
            {isEn ? 'Terms & Notes (Four-Winners)' : 'الشروط والملاحظات (الأربعة رابحون)'}
          </label>
          <textarea
            rows={5}
            value={termsNotes}
            onChange={(e) => setTermsNotes(e.target.value)}
            disabled={disableDetails}
            className="w-full p-3 rounded-xl app-input disabled:opacity-60 leading-relaxed"
          />
        </div>
      </form>
    </BottomSheet>
  );
}

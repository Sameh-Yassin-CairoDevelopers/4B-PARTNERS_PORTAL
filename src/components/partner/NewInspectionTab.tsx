import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Circle,
  Loader2,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { logActivity } from '../../lib/activityLog.ts';
import {
  getCheckItemLabel,
  getPhotoSlotLabel,
  getVehicleCategoryLabel,
  getVerdictLabel,
  translateServerError,
  useI18n,
} from '../../lib/i18n.ts';
import { compressInspectionPhoto } from '../../lib/imageCompressor.ts';
import { portalService, type UploadedDraftPhoto } from '../../lib/portalService.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import {
  DEFAULT_INSPECTION_CHECKS,
  PHOTO_SLOTS,
  VEHICLE_CATEGORIES,
  type InspectionCheckItem,
  type InspectionPhotoItem,
  type InspectionVerdict,
  type PartnerBranch,
  type PortalUser,
  type VehicleCategory,
  type VehicleInspection,
} from '../../types/portal.ts';

interface NewInspectionTabProps {
  user: PortalUser;
  branches: PartnerBranch[];
  onCreated: (inspection: VehicleInspection) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const currentYear = new Date().getFullYear();

function SectionHeader({
  title,
  complete,
  counter,
}: {
  title: string;
  complete: boolean;
  counter?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2
        className={`text-xs font-bold transition-colors ${
          complete
            ? 'text-[#08734A] dark:text-[#34D399]'
            : 'text-[#062F4A] dark:text-slate-100'
        }`}
      >
        {title}
      </h2>
      <div className="inline-flex items-center gap-1.5 shrink-0">
        {counter && (
          <span
            className={`text-[11px] font-semibold tabular-nums ${
              complete
                ? 'text-[#08734A] dark:text-[#34D399]'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {counter}
          </span>
        )}
        {complete ? (
          <CheckCircle2
            className="w-4 h-4 text-[#1F8B55] dark:text-[#34D399] transition-transform duration-200 scale-105"
            aria-hidden="true"
          />
        ) : (
          <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}

const baseCardClass =
  'bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-3.5 transition-colors duration-200';
const inputBaseClass =
  'w-full min-h-[40px] px-3 rounded-xl border bg-[#F8FAFC] dark:bg-[#081520] text-sm text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#30649C] transition-shadow';
const labelClass = 'block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1';

export function NewInspectionTab({
  user,
  branches,
  onCreated,
  onNotify,
}: NewInspectionTabProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const activeBranches = branches.filter((b) => b.is_active);
  const [branchId, setBranchId] = useState<string>(() =>
    activeBranches.length === 1 ? activeBranches[0].id : ''
  );

  const [captainName, setCaptainName] = useState('');
  const [captainPhone, setCaptainPhone] = useState('');
  const [captainNationalId, setCaptainNationalId] = useState('');

  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleYear, setVehicleYear] = useState(String(currentYear - 2));
  const [vehicleColor, setVehicleColor] = useState('');
  const [odometerKm, setOdometerKm] = useState('');
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory>('سيدان اقتصادي');

  const [checks, setChecks] = useState<InspectionCheckItem[]>(() =>
    DEFAULT_INSPECTION_CHECKS.map((c) => ({ ...c }))
  );
  const [verdict, setVerdict] = useState<InspectionVerdict | null>(null);
  const [technicianNotes, setTechnicianNotes] = useState('');
  const [photos, setPhotos] = useState<Record<string, UploadedDraftPhoto>>({});
  const [compressingSlot, setCompressingSlot] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (activeBranches.length === 1 && !branchId) {
      setBranchId(activeBranches[0].id);
    }
  }, [activeBranches, branchId]);

  // Smart completion state per section
  const branchComplete = activeBranches.length <= 1 || Boolean(branchId);

  const hasCaptainName = captainName.trim().length >= 2;
  const hasCaptainPhone = captainPhone.replace(/\D/g, '').length >= 8;
  const hasCaptainNationalId = captainNationalId.trim().length === 14;
  const captainDoneCount =
    (hasCaptainName ? 1 : 0) + (hasCaptainPhone ? 1 : 0) + (hasCaptainNationalId ? 1 : 0);
  const captainComplete = captainDoneCount === 3;

  const parsedYearNum = parseInt(vehicleYear, 10);
  const hasValidYear =
    Number.isFinite(parsedYearNum) && parsedYearNum >= 1995 && parsedYearNum <= currentYear + 1;
  const hasPlate = plateNumber.trim().length >= 2;
  const hasMake = vehicleMake.trim().length >= 2;
  const hasModel = vehicleModel.trim().length >= 1;
  const hasColor = vehicleColor.trim().length >= 2;
  const vehicleDoneCount = [hasPlate, hasMake, hasModel, hasColor, hasValidYear].filter(
    Boolean
  ).length;
  const vehicleComplete = vehicleDoneCount === 5;

  const completedChecksCount = checks.filter(
    (c) => c.status === 'pass' || c.note.trim().length > 0
  ).length;
  const checksComplete = completedChecksCount === checks.length;

  const verdictComplete = verdict !== null;

  const photosCount = Object.keys(photos).length;
  const photosComplete = photosCount === PHOTO_SLOTS.length;

  const totalSections = 6;
  const completedSections = [
    branchComplete,
    captainComplete,
    vehicleComplete,
    checksComplete,
    verdictComplete,
    photosComplete,
  ].filter(Boolean).length;
  const progressPct = Math.round((completedSections / totalSections) * 100);

  const updateCheckStatus = (key: InspectionCheckItem['key'], status: 'pass' | 'note') => {
    triggerHaptic('select');
    setChecks((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, status, note: status === 'pass' ? '' : item.note } : item
      )
    );
  };

  const updateCheckNote = (key: InspectionCheckItem['key'], note: string) => {
    setChecks((prev) => prev.map((item) => (item.key === key ? { ...item, note } : item)));
  };

  const handlePhotoSelect = async (
    slot: InspectionPhotoItem['slot'],
    label: string,
    file: File | null | undefined
  ) => {
    if (!file) return;
    setCompressingSlot(slot);
    try {
      const compressed = await compressInspectionPhoto(file);
      setPhotos((prev) => ({
        ...prev,
        [slot]: {
          slot,
          label,
          blob: compressed.blob,
          dataUrl: compressed.dataUrl,
          sizeKb: compressed.sizeKb,
        },
      }));
      triggerHaptic('select');
      logActivity({
        category: 'inspections',
        action: 'photo_added',
        actor_name: user.display_name,
        actor_role: user.role,
        summary: `رفع صورة "${label}" (${compressed.sizeKb} KB)`,
        details: plateNumber.trim() ? `للمركبة: ${plateNumber.trim()}` : undefined,
        plate_number: plateNumber.trim() || undefined,
        captain_name: captainName.trim() || undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      onNotify(
        'error',
        msg
          ? translateServerError(msg, lang)
          : isEn
            ? 'Failed to process photo'
            : 'تعذر تجهيز الصورة'
      );
    } finally {
      setCompressingSlot(null);
      const inputEl = fileInputRefs.current[slot];
      if (inputEl) inputEl.value = '';
    }
  };

  const removePhoto = (slot: string) => {
    const removed = photos[slot];
    setPhotos((prev) => {
      const next = { ...prev };
      delete next[slot];
      return next;
    });
    if (removed) {
      logActivity({
        category: 'inspections',
        action: 'photo_removed',
        actor_name: user.display_name,
        actor_role: user.role,
        summary: `حذف صورة "${removed.label}" قبل الإرسال`,
        details: plateNumber.trim() ? `للمركبة: ${plateNumber.trim()}` : undefined,
        plate_number: plateNumber.trim() || undefined,
        captain_name: captainName.trim() || undefined,
      });
    }
  };

  const resetForm = () => {
    setBranchId(activeBranches.length === 1 ? activeBranches[0].id : '');
    setCaptainName('');
    setCaptainPhone('');
    setCaptainNationalId('');
    setPlateNumber('');
    setVehicleMake('');
    setVehicleModel('');
    setVehicleYear(String(currentYear - 2));
    setVehicleColor('');
    setOdometerKm('');
    setVehicleCategory('سيدان اقتصادي');
    setChecks(DEFAULT_INSPECTION_CHECKS.map((c) => ({ ...c })));
    setVerdict(null);
    setTechnicianNotes('');
    setPhotos({});
    setInvalidFields({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user.linked_partner_id) {
      onNotify(
        'error',
        isEn ? 'Account is not linked to a partner' : 'هذا الحساب غير مرتبط بشريك ميداني'
      );
      return;
    }

    const missing: Record<string, boolean> = {};
    if (activeBranches.length > 1 && !branchId) missing.branchId = true;
    if (!captainName.trim()) missing.captainName = true;
    if (!captainPhone.trim()) missing.captainPhone = true;
    if (!plateNumber.trim()) missing.plateNumber = true;
    if (!vehicleMake.trim()) missing.vehicleMake = true;
    if (!vehicleModel.trim()) missing.vehicleModel = true;
    if (!vehicleColor.trim()) missing.vehicleColor = true;
    if (!verdict) missing.verdict = true;
    setInvalidFields(missing);

    if (missing.branchId) {
      triggerHaptic('error');
      onNotify('error', isEn ? 'Select a branch first' : 'اختر الفرع أولاً');
      return;
    }
    if (missing.captainName || missing.captainPhone) {
      triggerHaptic('error');
      onNotify(
        'error',
        isEn ? 'Enter captain name and phone number' : 'أدخل اسم الكابتن ورقم الهاتف'
      );
      return;
    }
    if (missing.plateNumber || missing.vehicleMake || missing.vehicleModel || missing.vehicleColor) {
      triggerHaptic('error');
      onNotify(
        'error',
        isEn
          ? 'Complete vehicle details (plate, make, model, color)'
          : 'أكمل بيانات المركبة الأساسية (اللوحة، الماركة، الموديل، اللون)'
      );
      return;
    }
    if (!hasValidYear) {
      triggerHaptic('error');
      onNotify('error', isEn ? 'Enter a valid manufacturing year' : 'أدخل سنة صنع صحيحة');
      return;
    }
    const parsedOdo = parseInt(odometerKm || '0', 10);
    if (!Number.isFinite(parsedOdo) || parsedOdo < 0) {
      triggerHaptic('error');
      onNotify('error', isEn ? 'Enter a valid odometer reading' : 'أدخل قراءة عداد صحيحة');
      return;
    }
    if (!verdict) {
      triggerHaptic('error');
      onNotify('error', isEn ? 'Select final verdict' : 'اختر التقييم الفني النهائي');
      return;
    }

    setSubmitting(true);
    try {
      const created = await portalService.submitInspection({
        partner_id: user.linked_partner_id,
        branch_id: branchId || activeBranches[0]?.id || null,
        submitted_by_user_id: user.id,
        submitted_by_name: user.display_name,
        captain_name: captainName,
        captain_phone: captainPhone,
        captain_national_id: captainNationalId || null,
        plate_number: plateNumber,
        vehicle_make: vehicleMake,
        vehicle_model: vehicleModel,
        vehicle_year: parsedYearNum,
        vehicle_color: vehicleColor,
        odometer_km: parsedOdo,
        vehicle_category: vehicleCategory,
        checks,
        verdict,
        technician_notes: technicianNotes || null,
        photos: Object.values(photos),
      });
      triggerHaptic('success');
      resetForm();
      onCreated(created);
      onNotify(
        'success',
        isEn
          ? `Inspection submitted — ${created.inspection_code}`
          : `تم إرسال الكشف بنجاح — ${created.inspection_code}`
      );
    } catch (err) {
      triggerHaptic('error');
      const msg = err instanceof Error ? err.message : 'تعذر إرسال كشف الفحص';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      {/* Compact live completion meter */}
      <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-xl px-3.5 py-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span className="text-slate-600 dark:text-slate-300">
            {isEn ? 'Completed Sections' : 'اكتمال الأقسام'}
          </span>
          <span
            className={`tabular-nums ${
              completedSections === totalSections
                ? 'text-[#08734A] dark:text-[#34D399]'
                : 'text-[#062F4A] dark:text-slate-100'
            }`}
          >
            {completedSections}/{totalSections}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#081520] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#1F8B55] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Branch selector */}
      <section
        className={`${baseCardClass} space-y-2 ${branchComplete ? 'card-completed' : ''} ${
          invalidFields.branchId ? 'input-error-glow' : ''
        }`}
      >
        <SectionHeader
          title={isEn ? 'Branch' : 'الفرع'}
          complete={branchComplete}
          counter={branchComplete ? '1/1' : '0/1'}
        />
        {activeBranches.length > 1 ? (
          <select
            value={branchId}
            onChange={(e) => {
              const val = e.target.value;
              setBranchId(val);
              if (val) triggerHaptic('select');
              if (invalidFields.branchId) setInvalidFields((p) => ({ ...p, branchId: false }));
            }}
            className={`${inputBaseClass} border-slate-300 dark:border-[#244861]`}
            aria-label={isEn ? 'Select Branch' : 'اختيار الفرع'}
          >
            <option value="">{isEn ? 'Select branch...' : 'اختر الفرع...'}</option>
            {activeBranches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.branch_name} — {branch.area || branch.governorate}
              </option>
            ))}
          </select>
        ) : (
          <div className="text-xs font-medium text-[#062F4A] dark:text-slate-200">
            {activeBranches[0]
              ? `${activeBranches[0].branch_name} · ${activeBranches[0].area || activeBranches[0].governorate}`
              : isEn
                ? 'Main Branch'
                : 'الفرع الرئيسي'}
          </div>
        )}
      </section>

      {/* Captain info */}
      <section className={`${baseCardClass} space-y-2.5 ${captainComplete ? 'card-completed' : ''}`}>
        <SectionHeader
          title={isEn ? 'Captain Details' : 'بيانات الكابتن'}
          complete={captainComplete}
          counter={`${captainDoneCount}/3`}
        />
        <div className="grid grid-cols-2 gap-2.5">
          <div className="col-span-2">
            <label className={labelClass}>
              {isEn ? 'Captain Name *' : 'اسم الكابتن *'}
            </label>
            <input
              type="text"
              value={captainName}
              onChange={(e) => {
                setCaptainName(e.target.value);
                if (invalidFields.captainName) setInvalidFields((p) => ({ ...p, captainName: false }));
              }}
              placeholder={isEn ? 'Full name' : 'الاسم الثلاثي'}
              className={`${inputBaseClass} ${
                invalidFields.captainName ? 'input-error-glow' : 'border-slate-300 dark:border-[#244861]'
              }`}
            />
          </div>
          <div>
            <label className={labelClass}>
              {isEn ? 'Phone *' : 'الهاتف *'}
            </label>
            <input
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={captainPhone}
              onChange={(e) => {
                setCaptainPhone(e.target.value);
                if (invalidFields.captainPhone) setInvalidFields((p) => ({ ...p, captainPhone: false }));
              }}
              placeholder="01XXXXXXXXX"
              className={`${inputBaseClass} text-start tabular-nums ${
                invalidFields.captainPhone ? 'input-error-glow' : 'border-slate-300 dark:border-[#244861]'
              }`}
            />
          </div>
          <div>
            <label className={labelClass}>
              {isEn ? 'National ID' : 'الرقم القومي'}
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={14}
              value={captainNationalId}
              onChange={(e) => setCaptainNationalId(e.target.value.replace(/\D/g, ''))}
              placeholder={isEn ? '14 digits' : '14 رقم'}
              className={`${inputBaseClass} tabular-nums border-slate-300 dark:border-[#244861]`}
            />
          </div>
        </div>
      </section>

      {/* Vehicle info */}
      <section className={`${baseCardClass} space-y-2.5 ${vehicleComplete ? 'card-completed' : ''}`}>
        <SectionHeader
          title={isEn ? 'Vehicle Details' : 'بيانات السيارة'}
          complete={vehicleComplete}
          counter={`${vehicleDoneCount}/5`}
        />
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={labelClass}>
              {isEn ? 'Plate Number *' : 'رقم اللوحة *'}
            </label>
            <input
              type="text"
              value={plateNumber}
              onChange={(e) => {
                setPlateNumber(e.target.value);
                if (invalidFields.plateNumber) setInvalidFields((p) => ({ ...p, plateNumber: false }));
              }}
              placeholder={isEn ? 'ABC 1234' : 'أ ب ج 1234'}
              className={`${inputBaseClass} ${
                invalidFields.plateNumber ? 'input-error-glow' : 'border-slate-300 dark:border-[#244861]'
              }`}
            />
          </div>
          <div>
            <label className={labelClass}>
              {isEn ? 'Category' : 'فئة المركبة'}
            </label>
            <select
              value={vehicleCategory}
              onChange={(e) => setVehicleCategory(e.target.value as VehicleCategory)}
              className={`${inputBaseClass} border-slate-300 dark:border-[#244861]`}
            >
              {VEHICLE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {getVehicleCategoryLabel(cat, lang)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>
              {isEn ? 'Make *' : 'الماركة *'}
            </label>
            <input
              type="text"
              value={vehicleMake}
              onChange={(e) => {
                setVehicleMake(e.target.value);
                if (invalidFields.vehicleMake) setInvalidFields((p) => ({ ...p, vehicleMake: false }));
              }}
              placeholder={isEn ? 'Hyundai' : 'هيونداي'}
              className={`${inputBaseClass} ${
                invalidFields.vehicleMake ? 'input-error-glow' : 'border-slate-300 dark:border-[#244861]'
              }`}
            />
          </div>
          <div>
            <label className={labelClass}>
              {isEn ? 'Model *' : 'الموديل *'}
            </label>
            <input
              type="text"
              value={vehicleModel}
              onChange={(e) => {
                setVehicleModel(e.target.value);
                if (invalidFields.vehicleModel) setInvalidFields((p) => ({ ...p, vehicleModel: false }));
              }}
              placeholder={isEn ? 'Elantra' : 'إلنترا'}
              className={`${inputBaseClass} ${
                invalidFields.vehicleModel ? 'input-error-glow' : 'border-slate-300 dark:border-[#244861]'
              }`}
            />
          </div>
          <div>
            <label className={labelClass}>
              {isEn ? 'Year *' : 'سنة الصنع *'}
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1995}
              max={currentYear + 1}
              value={vehicleYear}
              onChange={(e) => setVehicleYear(e.target.value)}
              className={`${inputBaseClass} tabular-nums border-slate-300 dark:border-[#244861]`}
            />
          </div>
          <div>
            <label className={labelClass}>
              {isEn ? 'Color *' : 'اللون *'}
            </label>
            <input
              type="text"
              value={vehicleColor}
              onChange={(e) => {
                setVehicleColor(e.target.value);
                if (invalidFields.vehicleColor) setInvalidFields((p) => ({ ...p, vehicleColor: false }));
              }}
              placeholder={isEn ? 'White' : 'أبيض'}
              className={`${inputBaseClass} ${
                invalidFields.vehicleColor ? 'input-error-glow' : 'border-slate-300 dark:border-[#244861]'
              }`}
            />
          </div>
          <div className="col-span-2">
            <label className={labelClass}>
              {isEn ? 'Odometer (km)' : 'قراءة العداد (كم)'}
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              placeholder="45000"
              className={`${inputBaseClass} tabular-nums border-slate-300 dark:border-[#244861]`}
            />
          </div>
        </div>
      </section>

      {/* 5 checks — compact single-row toggles */}
      <section className={`${baseCardClass} space-y-2 ${checksComplete ? 'card-completed' : ''}`}>
        <SectionHeader
          title={isEn ? '5-Point Checklist' : 'بنود الفحص الخمسة'}
          complete={checksComplete}
          counter={`${completedChecksCount}/5`}
        />
        <div className="divide-y divide-slate-200/80 dark:divide-[#1D3A4F]">
          {checks.map((item, idx) => (
            <div key={item.key} className="py-2 first:pt-1 last:pb-0.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#062F4A] dark:text-slate-100 leading-snug">
                  {idx + 1}. {getCheckItemLabel(item, lang)}
                </span>
                <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-[#081520] p-0.5 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCheckStatus(item.key, 'pass')}
                    className={`min-h-[34px] px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                      item.status === 'pass'
                        ? 'bg-[#08734A] text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#062F4A] dark:hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {isEn ? 'Pass' : 'ناجح'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCheckStatus(item.key, 'note')}
                    className={`min-h-[34px] px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                      item.status === 'note'
                        ? 'bg-[#D9A441] text-[#062F4A]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#062F4A] dark:hover:text-white'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {isEn ? 'Note' : 'ملاحظة'}
                  </button>
                </div>
              </div>
              {item.status === 'note' && (
                <input
                  type="text"
                  value={item.note}
                  onChange={(e) => updateCheckNote(item.key, e.target.value)}
                  placeholder={isEn ? 'Write technical note...' : 'اكتب الملاحظة الفنية باختصار...'}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#D9A441]/60 bg-[#D9A441]/5 dark:bg-[#D9A441]/10 text-xs text-[#062F4A] dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D9A441]"
                />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Final verdict — compact 3-column row */}
      <section
        className={`${baseCardClass} space-y-2.5 ${verdictComplete ? 'card-completed' : ''} ${
          invalidFields.verdict ? 'input-error-glow' : ''
        }`}
      >
        <SectionHeader
          title={isEn ? 'Final Technical Verdict' : 'التقييم الفني النهائي'}
          complete={verdictComplete}
          counter={verdictComplete ? '1/1' : '0/1'}
        />
        <div className="grid grid-cols-3 gap-2">
          {(['fit', 'conditional', 'unfit'] as InspectionVerdict[]).map((value) => {
            const active = verdict === value;
            const activeClasses =
              value === 'fit'
                ? 'bg-[#08734A] text-white border-[#08734A]'
                : value === 'conditional'
                  ? 'bg-[#D9A441] text-[#062F4A] border-[#D9A441]'
                  : 'bg-[#B71919] text-white border-[#B71919]';
            return (
              <button
                key={value}
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setVerdict(value);
                  if (invalidFields.verdict) setInvalidFields((p) => ({ ...p, verdict: false }));
                }}
                className={`min-h-[42px] px-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap truncate ${
                  active
                    ? activeClasses
                    : 'bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-200 border-slate-200 dark:border-[#244861] hover:bg-slate-100 dark:hover:bg-[#132C3E]'
                }`}
              >
                {value === 'fit' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                {value === 'conditional' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                {value === 'unfit' && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{getVerdictLabel(value, lang)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Photos (up to 4) — sleek 2x2 grid */}
      <section className={`${baseCardClass} space-y-2.5 ${photosComplete ? 'card-completed' : ''}`}>
        <SectionHeader
          title={isEn ? 'Vehicle Photos' : 'صور المركبة'}
          complete={photosComplete}
          counter={`${photosCount}/${PHOTO_SLOTS.length}`}
        />

        <div className="grid grid-cols-2 gap-2.5">
          {PHOTO_SLOTS.map(({ slot, label }) => {
            const photo = photos[slot];
            const isCompressing = compressingSlot === slot;
            const slotLabel = getPhotoSlotLabel(slot, label, lang);
            return (
              <div
                key={slot}
                className={`rounded-xl border overflow-hidden transition-colors ${
                  photo
                    ? 'border-[#1F8B55]/60 bg-[#F8FAFC] dark:bg-[#081520]'
                    : 'border-slate-200 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]'
                }`}
              >
                <input
                  ref={(el) => {
                    fileInputRefs.current[slot] = el;
                  }}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handlePhotoSelect(slot, label, e.target.files?.[0])}
                />

                {photo ? (
                  <div className="relative aspect-[16/10]">
                    <img
                      src={photo.dataUrl}
                      alt={slotLabel}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 flex items-end justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-white truncate">{slotLabel}</div>
                        <div className="text-[10px] text-white/80 tabular-nums">
                          {photo.sizeKb} KB
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePhoto(slot)}
                        className="min-w-[32px] min-h-[32px] rounded-lg bg-black/55 hover:bg-[#B71919] text-white inline-flex items-center justify-center shrink-0 transition-colors"
                        aria-label={isEn ? `Remove ${slotLabel}` : `حذف صورة ${slotLabel}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isCompressing}
                    onClick={() => fileInputRefs.current[slot]?.click()}
                    className="w-full aspect-[16/10] flex flex-col items-center justify-center gap-1 px-2 text-center hover:bg-slate-100 dark:hover:bg-[#132C3E] transition-colors disabled:opacity-60"
                  >
                    {isCompressing ? (
                      <Loader2 className="w-5 h-5 animate-spin text-[#07558B]" />
                    ) : (
                      <Camera className="w-5 h-5 text-[#07558B] dark:text-[#60A5FA]" />
                    )}
                    <span className="text-[11px] font-medium text-[#062F4A] dark:text-slate-200 leading-tight">
                      {slotLabel}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <Upload className="w-2.5 h-2.5" />
                      {isEn ? 'Upload' : 'رفع صورة'}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Notes & Submit */}
      <section className={`${baseCardClass} space-y-3`}>
        <div>
          <label htmlFor="tech-notes" className={labelClass}>
            {isEn ? 'Technician Notes' : 'ملاحظات الفني'}
          </label>
          <textarea
            id="tech-notes"
            rows={2}
            value={technicianNotes}
            onChange={(e) => setTechnicianNotes(e.target.value)}
            placeholder={isEn ? 'Additional notes...' : 'أي ملاحظات إضافية عن حالة السيارة...'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-sm text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-glow w-full min-h-[44px] px-4 rounded-xl bg-[#30649C] hover:bg-[#28557F] active:bg-[#1F4571] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{isEn ? 'Submit Inspection' : 'إرسال كشف الفحص'}</span>
        </button>
      </section>
    </form>
  );
}

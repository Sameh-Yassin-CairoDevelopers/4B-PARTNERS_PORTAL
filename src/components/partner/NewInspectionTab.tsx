import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { compressInspectionPhoto } from '../../lib/imageCompressor.ts';
import { logActivity } from '../../lib/activityLog.ts';
import { portalService, type UploadedDraftPhoto } from '../../lib/portalService.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import {
  DEFAULT_INSPECTION_CHECKS,
  PHOTO_SLOTS,
  VEHICLE_CATEGORIES,
  VERDICT_LABELS,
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

export function NewInspectionTab({
  user,
  branches,
  onCreated,
  onNotify,
}: NewInspectionTabProps) {
  const activeBranches = branches.filter((b) => b.is_active);
  const [branchId, setBranchId] = useState<string>(activeBranches[0]?.id || '');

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
  const [verdict, setVerdict] = useState<InspectionVerdict>('fit');
  const [technicianNotes, setTechnicianNotes] = useState('');
  const [photos, setPhotos] = useState<Record<string, UploadedDraftPhoto>>({});
  const [compressingSlot, setCompressingSlot] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (!branchId && activeBranches.length > 0) {
      setBranchId(activeBranches[0].id);
    }
  }, [activeBranches, branchId]);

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
        details: plateNumber.trim() ? `للمركبة: ${plateNumber.trim()}` : 'أثناء تجهيز طلب فحص جديد',
        plate_number: plateNumber.trim() || undefined,
        captain_name: captainName.trim() || undefined,
      });
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'تعذر تجهيز الصورة');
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
    setVerdict('fit');
    setTechnicianNotes('');
    setPhotos({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user.linked_partner_id) {
      onNotify('error', 'هذا الحساب غير مرتبط بشريك ميداني');
      return;
    }
    const missing: Record<string, boolean> = {};
    if (!captainName.trim()) missing.captainName = true;
    if (!captainPhone.trim()) missing.captainPhone = true;
    if (!plateNumber.trim()) missing.plateNumber = true;
    if (!vehicleMake.trim()) missing.vehicleMake = true;
    if (!vehicleModel.trim()) missing.vehicleModel = true;
    if (!vehicleColor.trim()) missing.vehicleColor = true;
    setInvalidFields(missing);

    if (missing.captainName || missing.captainPhone) {
      triggerHaptic('error');
      onNotify('error', 'أدخل اسم الكابتن ورقم الهاتف');
      return;
    }
    if (missing.plateNumber || missing.vehicleMake || missing.vehicleModel || missing.vehicleColor) {
      triggerHaptic('error');
      onNotify('error', 'أكمل بيانات المركبة الأساسية (اللوحة، الماركة، الموديل، اللون)');
      return;
    }
    const parsedYear = parseInt(vehicleYear, 10);
    if (!Number.isFinite(parsedYear) || parsedYear < 1995 || parsedYear > currentYear + 1) {
      triggerHaptic('error');
      onNotify('error', 'أدخل سنة صنع صحيحة');
      return;
    }
    const parsedOdo = parseInt(odometerKm || '0', 10);
    if (!Number.isFinite(parsedOdo) || parsedOdo < 0) {
      triggerHaptic('error');
      onNotify('error', 'أدخل قراءة عداد صحيحة');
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
        vehicle_year: parsedYear,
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
      onNotify('success', `تم إرسال الكشف بنجاح — ${created.inspection_code}`);
    } catch (err) {
      triggerHaptic('error');
      onNotify('error', err instanceof Error ? err.message : 'تعذر إرسال كشف الفحص');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {/* Branch selector (only when > 1 branch or display single) */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100">
          الفرع
        </h2>
        {activeBranches.length > 1 ? (
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
            aria-label="اختيار الفرع"
          >
            {activeBranches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.branch_name} — {branch.area || branch.governorate}
              </option>
            ))}
          </select>
        ) : (
          <div className="text-sm text-[#062F4A] dark:text-slate-200">
            {activeBranches[0]
              ? `${activeBranches[0].branch_name} · ${activeBranches[0].area || activeBranches[0].governorate}`
              : 'الفرع الرئيسي'}
          </div>
        )}
      </section>

      {/* Captain info */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-4 sm:p-5 space-y-3.5">
        <h2 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100">
          بيانات الكابتن
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              اسم الكابتن *
            </label>
            <input
              type="text"
              value={captainName}
              onChange={(e) => {
                setCaptainName(e.target.value);
                if (invalidFields.captainName) setInvalidFields((p) => ({ ...p, captainName: false }));
              }}
              placeholder="الاسم الثلاثي"
              className={`w-full min-h-[46px] px-3.5 rounded-xl border bg-[#F7F9FC] dark:bg-[#0B1623] text-[#0E1A2B] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#30649C] transition-shadow ${
                invalidFields.captainName ? 'input-error-glow' : 'border-[#E5EAF0] dark:border-[#233E5C]'
              }`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              رقم الهاتف *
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
              className={`w-full min-h-[46px] px-3.5 rounded-xl border bg-[#F7F9FC] dark:bg-[#0B1623] text-[#0E1A2B] dark:text-slate-100 text-right tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#30649C] transition-shadow ${
                invalidFields.captainPhone ? 'input-error-glow' : 'border-[#E5EAF0] dark:border-[#233E5C]'
              }`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              الرقم القومي (اختياري)
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={14}
              value={captainNationalId}
              onChange={(e) => setCaptainNationalId(e.target.value.replace(/\D/g, ''))}
              placeholder="14 رقم"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E5EAF0] dark:border-[#233E5C] bg-[#F7F9FC] dark:bg-[#0B1623] text-[#0E1A2B] dark:text-slate-100 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#30649C]"
            />
          </div>
        </div>
      </section>

      {/* Vehicle info */}
      <section className="bg-white dark:bg-[#122336] border border-slate-200 dark:border-[#233E5C] rounded-2xl p-4 sm:p-5 space-y-3.5">
        <h2 className="text-sm font-semibold text-[#0E1A2B] dark:text-slate-100">
          بيانات السيارة
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              رقم اللوحة *
            </label>
            <input
              type="text"
              value={plateNumber}
              onChange={(e) => {
                setPlateNumber(e.target.value);
                if (invalidFields.plateNumber) setInvalidFields((p) => ({ ...p, plateNumber: false }));
              }}
              placeholder="أ ب ج 1234"
              className={`w-full min-h-[46px] px-3.5 rounded-xl border bg-[#F7F9FC] dark:bg-[#0B1623] text-[#0E1A2B] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#30649C] transition-shadow ${
                invalidFields.plateNumber ? 'input-error-glow' : 'border-[#E5EAF0] dark:border-[#233E5C]'
              }`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              الماركة *
            </label>
            <input
              type="text"
              value={vehicleMake}
              onChange={(e) => setVehicleMake(e.target.value)}
              placeholder="هيونداي"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              الموديل *
            </label>
            <input
              type="text"
              value={vehicleModel}
              onChange={(e) => setVehicleModel(e.target.value)}
              placeholder="إلنترا"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              سنة الصنع *
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1995}
              max={currentYear + 1}
              value={vehicleYear}
              onChange={(e) => setVehicleYear(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#07558B]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              اللون *
            </label>
            <input
              type="text"
              value={vehicleColor}
              onChange={(e) => setVehicleColor(e.target.value)}
              placeholder="أبيض"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              قراءة العداد (كم)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              placeholder="45000"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              فئة المركبة
            </label>
            <select
              value={vehicleCategory}
              onChange={(e) => setVehicleCategory(e.target.value as VehicleCategory)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
            >
              {VEHICLE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 5 checks */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100 mb-2">
          بنود الفحص الخمسة
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-[#1D3A4F]">
          {checks.map((item, idx) => (
            <div key={item.key} className="py-3.5 first:pt-2 last:pb-1 space-y-2.5">
              <div className="flex flex-col gap-2.5">
                <span className="text-sm font-medium text-[#062F4A] dark:text-slate-100">
                  {idx + 1}. {item.label}
                </span>
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-[#081520] p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => updateCheckStatus(item.key, 'pass')}
                    className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      item.status === 'pass'
                        ? 'bg-[#08734A] text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#062F4A] dark:hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    ناجح
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCheckStatus(item.key, 'note')}
                    className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      item.status === 'note'
                        ? 'bg-[#D9A441] text-[#062F4A]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#062F4A] dark:hover:text-white'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    ملاحظة
                  </button>
                </div>
              </div>
              {item.status === 'note' && (
                <input
                  type="text"
                  value={item.note}
                  onChange={(e) => updateCheckNote(item.key, e.target.value)}
                  placeholder="اكتب الملاحظة الفنية باختصار..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D9A441]/60 bg-[#D9A441]/5 dark:bg-[#D9A441]/10 text-[#062F4A] dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D9A441]"
                />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Final verdict */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100">
          التقييم الفني النهائي
        </h2>
        <div className="grid grid-cols-1 gap-2.5">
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
                }}
                className={`min-h-[48px] px-3 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  active
                    ? activeClasses
                    : 'bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-200 border-slate-200 dark:border-[#244861] hover:bg-slate-100 dark:hover:bg-[#132C3E]'
                }`}
              >
                {value === 'fit' && <CheckCircle2 className="w-4 h-4" />}
                {value === 'conditional' && <AlertTriangle className="w-4 h-4" />}
                {value === 'unfit' && <XCircle className="w-4 h-4" />}
                {VERDICT_LABELS[value]}
              </button>
            );
          })}
        </div>
      </section>

      {/* Photos (up to 4) */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100">
            صور المركبة ({Object.keys(photos).length}/4)
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ضغط تلقائي 960px
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {PHOTO_SLOTS.map(({ slot, label }) => {
            const photo = photos[slot];
            const isCompressing = compressingSlot === slot;
            return (
              <div
                key={slot}
                className="rounded-xl border border-slate-200 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] overflow-hidden"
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
                  <div className="relative aspect-[4/3]">
                    <img
                      src={photo.dataUrl}
                      alt={label}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-white truncate">{label}</div>
                        <div className="text-[10px] text-white/80 tabular-nums">
                          {photo.sizeKb} KB
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePhoto(slot)}
                        className="min-w-[36px] min-h-[36px] rounded-lg bg-black/55 hover:bg-[#B71919] text-white inline-flex items-center justify-center shrink-0 transition-colors"
                        aria-label={`حذف صورة ${label}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isCompressing}
                    onClick={() => fileInputRefs.current[slot]?.click()}
                    className="w-full aspect-[4/3] flex flex-col items-center justify-center gap-1.5 px-2 text-center hover:bg-slate-100 dark:hover:bg-[#132C3E] transition-colors disabled:opacity-60"
                  >
                    {isCompressing ? (
                      <Loader2 className="w-6 h-6 animate-spin text-[#07558B]" />
                    ) : (
                      <Camera className="w-6 h-6 text-[#07558B] dark:text-[#60A5FA]" />
                    )}
                    <span className="text-xs font-medium text-[#062F4A] dark:text-slate-200 leading-tight">
                      {label}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <Upload className="w-3 h-3" />
                      التقاط أو رفع
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Notes & Submit */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <label
            htmlFor="tech-notes"
            className="block text-sm font-semibold text-[#062F4A] dark:text-slate-100 mb-1.5"
          >
            ملاحظات الفني
          </label>
          <textarea
            id="tech-notes"
            rows={3}
            value={technicianNotes}
            onChange={(e) => setTechnicianNotes(e.target.value)}
            placeholder="أي ملاحظات إضافية عن حالة السيارة..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-glow w-full min-h-[50px] px-5 rounded-xl bg-[#30649C] hover:bg-[#28557F] active:bg-[#1F4571] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-4.5 h-4.5 animate-spin" />}
          <span>إرسال كشف الفحص</span>
        </button>
      </section>
    </form>
  );
}

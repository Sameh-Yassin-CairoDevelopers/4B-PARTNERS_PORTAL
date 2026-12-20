import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Receipt,
  Trash2,
  Upload,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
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
  CENTER_SERVICE_OPTIONS,
  CHECK_PRESET_OPTIONS,
  getVehicleYears,
  MIN_VEHICLE_YEAR,
  VEHICLE_COLORS,
  VEHICLE_MAKES,
} from '../../lib/vehicleCatalog.ts';
import {
  DEFAULT_INSPECTION_CHECKS,
  PHOTO_SLOTS,
  VEHICLE_CATEGORIES,
  type CenterWorkReport,
  type InspectionCheckItem,
  type InspectionCheckKey,
  type InspectionPhotoItem,
  type InspectionVerdict,
  type PartnerBranch,
  type PortalUser,
  type VehicleCategory,
  type VehicleInspection,
} from '../../types/portal.ts';
import { BottomSheet } from '../ui/BottomSheet.tsx';

interface NewInspectionTabProps {
  user: PortalUser;
  branches: PartnerBranch[];
  selectedBranchId: string;
  canUploadPhotos?: boolean;
  canRecordServices?: boolean;
  onCreated: (inspection: VehicleInspection) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type FormSectionKey =
  | 'captain'
  | 'vehicle'
  | 'checks'
  | 'photos'
  | 'notes'
  | 'centerWork'
  | 'verdict';

type DraftCheckStatus = 'pending' | 'pass' | 'note';

interface DraftCheckItem extends Omit<InspectionCheckItem, 'status'> {
  status: DraftCheckStatus;
}

function createInitialDraftChecks(): DraftCheckItem[] {
  return DEFAULT_INSPECTION_CHECKS.map((c) => ({
    ...c,
    status: 'pending',
    selected_notes: [],
    note: '',
  }));
}

const OTHER_OPTION = '__other__';
const currentYear = new Date().getFullYear();
const VEHICLE_YEARS = getVehicleYears();

function SectionHeader({
  title,
  complete,
  counter,
  open,
  onToggle,
  showCircle = true,
}: {
  title: string;
  complete: boolean;
  counter?: string;
  open: boolean;
  onToggle: () => void;
  showCircle?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={`w-full px-4 py-3.5 flex items-center justify-between gap-2 text-start cursor-pointer select-none transition-colors ${
        open ? 'border-b' : ''
      } hover:opacity-95`}
      style={
        complete
          ? {
              backgroundColor: 'var(--app-success-soft)',
              borderColor: 'var(--app-success-border)',
            }
          : open
            ? {
                backgroundColor: 'var(--app-surface-2)',
                borderColor: 'var(--app-border)',
              }
            : {
                borderColor: 'transparent',
              }
      }
    >
      <h2
        className="text-[14px] font-bold leading-snug transition-colors"
        style={{
          color: complete ? 'var(--app-success-text)' : 'var(--app-heading)',
        }}
      >
        {title}
      </h2>
      <div className="inline-flex items-center gap-2 shrink-0">
        {counter && (
          <span
            className="text-xs font-bold tabular-nums"
            style={{
              color: complete ? 'var(--app-success-text)' : 'var(--app-muted)',
            }}
          >
            {counter}
          </span>
        )}
        {complete ? (
          <CheckCircle2
            className="w-4 h-4 transition-transform duration-200 scale-105"
            style={{ color: 'var(--app-success)' }}
            aria-hidden="true"
          />
        ) : showCircle ? (
          <Circle
            className="w-4 h-4"
            style={{ color: 'var(--app-muted-2)' }}
            aria-hidden="true"
          />
        ) : null}
        <span
          className="w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors"
          style={
            complete
              ? {
                  backgroundColor: 'var(--app-success-soft)',
                  color: 'var(--app-success-text)',
                }
              : {
                  backgroundColor: 'var(--app-surface-2)',
                  color: 'var(--app-muted)',
                }
          }
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </span>
      </div>
    </button>
  );
}

const baseCardClass =
  'app-card rounded-2xl overflow-hidden transition-all duration-200';
const inputBaseClass = 'app-input w-full min-h-[42px] px-3 rounded-xl text-sm';
const labelClass = 'block text-[11px] font-semibold mb-1 text-[var(--app-muted)]';

export function NewInspectionTab({
  user,
  branches,
  selectedBranchId,
  canUploadPhotos = true,
  canRecordServices = true,
  onCreated,
  onNotify,
}: NewInspectionTabProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  const activeBranches = useMemo(() => branches.filter((b) => b.is_active), [branches]);
  const activeBranch = useMemo(
    () =>
      activeBranches.find((b) => b.id === selectedBranchId) || activeBranches[0] || null,
    [activeBranches, selectedBranchId]
  );

  // Captain info (Name + Phone only — no National ID)
  const [captainName, setCaptainName] = useState('');
  const [captainPhone, setCaptainPhone] = useState('');

  // Vehicle info (50 makes, cascading models, 2012+ year select, 20 colors select)
  const [plateNumber, setPlateNumber] = useState('');
  const [selectedMakeId, setSelectedMakeId] = useState('');
  const [customMake, setCustomMake] = useState('');
  const [selectedModelVal, setSelectedModelVal] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [vehicleYear, setVehicleYear] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [odometerKm, setOdometerKm] = useState('');
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory>('سيدان اقتصادي');

  // Collapsible sections state
  const [openSections, setOpenSections] = useState<Record<FormSectionKey, boolean>>({
    captain: true,
    vehicle: false,
    checks: false,
    photos: false,
    notes: false,
    centerWork: false,
    verdict: false,
  });

  const toggleSection = (key: FormSectionKey) => {
    triggerHaptic('select');
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Detailed 9-point checks starting unselected ('pending') so it never auto-completes to 9/9
  const [checks, setChecks] = useState<DraftCheckItem[]>(() => createInitialDraftChecks());
  const [popupCheckKey, setPopupCheckKey] = useState<InspectionCheckKey | null>(null);

  // Notes, Center Services + Invoice, then Final Verdict before Submit
  const [technicianNotes, setTechnicianNotes] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [customService, setCustomService] = useState('');
  const [invoiceChoice, setInvoiceChoice] = useState<'unset' | 'none' | 'issued'>('unset');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceAmount, setInvoiceAmount] = useState('');
  const [verdict, setVerdict] = useState<InspectionVerdict | null>(null);
  const [photos, setPhotos] = useState<Record<string, UploadedDraftPhoto>>({});
  const [compressingSlot, setCompressingSlot] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const selectedMakeObj = useMemo(
    () => VEHICLE_MAKES.find((m) => m.id === selectedMakeId) || null,
    [selectedMakeId]
  );

  const resolvedMake =
    selectedMakeId === OTHER_OPTION
      ? customMake.trim()
      : selectedMakeObj
        ? isEn
          ? selectedMakeObj.en
          : selectedMakeObj.ar
        : '';

  const resolvedModel =
    selectedModelVal === OTHER_OPTION
      ? customModel.trim()
      : selectedModelVal.trim();

  // Smart section completion metrics (6 main cards)
  const hasCaptainName = captainName.trim().length >= 2;
  const hasCaptainPhone = captainPhone.replace(/\D/g, '').length >= 8;
  const captainDoneCount = (hasCaptainName ? 1 : 0) + (hasCaptainPhone ? 1 : 0);
  const captainComplete = captainDoneCount === 2;

  const parsedYearNum = parseInt(vehicleYear, 10);
  const hasValidYear =
    Number.isFinite(parsedYearNum) &&
    parsedYearNum >= MIN_VEHICLE_YEAR &&
    parsedYearNum <= currentYear + 1;
  const hasPlate = plateNumber.trim().length >= 2;
  const hasMake = resolvedMake.length >= 2;
  const hasModel = resolvedModel.length >= 1;
  const hasColor = vehicleColor.trim().length >= 2;
  const vehicleDoneCount = [hasPlate, hasMake, hasModel, hasValidYear, hasColor].filter(
    Boolean
  ).length;
  const vehicleComplete = vehicleDoneCount === 5;

  const completedChecksCount = checks.filter(
    (c) => c.status === 'pass' || (c.status === 'note' && c.note.trim().length > 0)
  ).length;
  const checksComplete = completedChecksCount === checks.length;

  const photosCount = Object.keys(photos).length;
  const photosComplete = photosCount === PHOTO_SLOTS.length;

  const hasAnyCenterService =
    selectedServices.length > 0 || customService.trim().length > 0;
  const invoiceIssued = hasAnyCenterService || invoiceChoice === 'issued';
  const hasValidInvoiceNumber = invoiceNumber.trim().length > 0;
  const centerWorkComplete = invoiceIssued
    ? hasValidInvoiceNumber
    : invoiceChoice === 'none';

  const verdictComplete = verdict !== null;

  const totalSections =
    4 + (canUploadPhotos ? 1 : 0) + (canRecordServices ? 1 : 0);
  const completedSections = [
    captainComplete,
    vehicleComplete,
    checksComplete,
    ...(canUploadPhotos ? [photosComplete] : []),
    ...(canRecordServices ? [centerWorkComplete] : []),
    verdictComplete,
  ].filter(Boolean).length;
  const progressPct = Math.round((completedSections / totalSections) * 100);

  const setCheckStatus = (key: InspectionCheckKey, status: 'pass' | 'note') => {
    triggerHaptic('select');
    setChecks((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        if (status === 'pass') {
          return { ...item, status: 'pass', selected_notes: [], note: '' };
        }
        return { ...item, status: 'note' };
      })
    );
    if (status === 'pass' && popupCheckKey === key) {
      setPopupCheckKey(null);
    }
    if (invalidFields[`check_${key}`]) {
      setInvalidFields((p) => ({ ...p, [`check_${key}`]: false }));
    }
  };

  const updateCheckScore = (key: InspectionCheckKey, rawScore: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(rawScore)));
    setChecks((prev) =>
      prev.map((item) => (item.key === key ? { ...item, score: clamped } : item))
    );
  };

  const stepCheckScore = (key: InspectionCheckKey, delta: number) => {
    triggerHaptic('select');
    setChecks((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const current = typeof item.score === 'number' ? item.score : 90;
        const next = Math.max(0, Math.min(100, current + delta));
        return { ...item, score: next };
      })
    );
  };

  const updateInlineCheckNote = (key: InspectionCheckKey, text: string) => {
    const presets = CHECK_PRESET_OPTIONS[key] || [];
    setChecks((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const matchingIds = presets
          .filter((p) => text.includes(isEn ? p.en : p.ar))
          .map((p) => p.id);
        return {
          ...item,
          status: 'note',
          selected_notes: matchingIds,
          note: text,
        };
      })
    );
    if (invalidFields[`check_${key}`] && text.trim().length > 0) {
      setInvalidFields((p) => ({ ...p, [`check_${key}`]: false }));
    }
  };

  const togglePresetOption = (key: InspectionCheckKey, optionId: string) => {
    triggerHaptic('select');
    const presets = CHECK_PRESET_OPTIONS[key] || [];
    const target = presets.find((p) => p.id === optionId);
    const labelText = target ? (isEn ? target.en : target.ar) : '';
    setChecks((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const currentIds = item.selected_notes || [];
        const exists = currentIds.includes(optionId);
        const nextIds = exists
          ? currentIds.filter((id) => id !== optionId)
          : [...currentIds, optionId];
        const parts = item.note
          .split(' · ')
          .map((s) => s.trim())
          .filter(Boolean);
        let nextParts: string[];
        if (exists) {
          nextParts = parts.filter((part) => part !== labelText);
        } else {
          nextParts = labelText && !parts.includes(labelText) ? [...parts, labelText] : parts;
        }
        return {
          ...item,
          status: 'note',
          selected_notes: nextIds,
          note: nextParts.join(' · '),
        };
      })
    );
    if (invalidFields[`check_${key}`]) {
      setInvalidFields((p) => ({ ...p, [`check_${key}`]: false }));
    }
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

  const toggleCenterService = (serviceId: string) => {
    triggerHaptic('select');
    setSelectedServices((prev) => {
      const exists = prev.includes(serviceId);
      const next = exists ? prev.filter((id) => id !== serviceId) : [...prev, serviceId];
      if (next.length > 0 || customService.trim().length > 0) {
        setInvoiceChoice('issued');
      }
      return next;
    });
  };

  const resetForm = () => {
    setCaptainName('');
    setCaptainPhone('');
    setPlateNumber('');
    setSelectedMakeId('');
    setCustomMake('');
    setSelectedModelVal('');
    setCustomModel('');
    setVehicleYear('');
    setVehicleColor('');
    setOdometerKm('');
    setVehicleCategory('سيدان اقتصادي');
    setChecks(createInitialDraftChecks());
    setPopupCheckKey(null);
    setTechnicianNotes('');
    setSelectedServices([]);
    setCustomService('');
    setInvoiceChoice('unset');
    setInvoiceNumber('');
    setInvoiceAmount('');
    setVerdict(null);
    setPhotos({});
    setInvalidFields({});
    setOpenSections({
      captain: true,
      vehicle: false,
      checks: false,
      photos: false,
      notes: false,
      centerWork: false,
      verdict: false,
    });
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
    if (!captainName.trim()) missing.captainName = true;
    if (!captainPhone.trim()) missing.captainPhone = true;
    if (!plateNumber.trim()) missing.plateNumber = true;
    if (!hasMake) missing.vehicleMake = true;
    if (!hasModel) missing.vehicleModel = true;
    if (!hasValidYear) missing.vehicleYear = true;
    if (!hasColor) missing.vehicleColor = true;
    let hasPendingChecks = false;
    let hasEmptyAlertNotes = false;
    for (const chk of checks) {
      if (chk.status === 'pending') {
        missing[`check_${chk.key}`] = true;
        hasPendingChecks = true;
      } else if (chk.status === 'note' && !chk.note.trim()) {
        missing[`check_${chk.key}`] = true;
        hasEmptyAlertNotes = true;
      }
    }
    if (canRecordServices && invoiceIssued && !invoiceNumber.trim()) {
      missing.invoiceNumber = true;
    }
    if (!verdict) missing.verdict = true;
    setInvalidFields(missing);

    if (missing.captainName || missing.captainPhone) {
      setOpenSections((p) => ({ ...p, captain: true }));
      triggerHaptic('error');
      onNotify(
        'error',
        isEn ? 'Enter captain name and phone number' : 'أدخل اسم الكابتن ورقم الهاتف'
      );
      return;
    }
    if (
      missing.plateNumber ||
      missing.vehicleMake ||
      missing.vehicleModel ||
      missing.vehicleYear ||
      missing.vehicleColor
    ) {
      setOpenSections((p) => ({ ...p, vehicle: true }));
      triggerHaptic('error');
      onNotify(
        'error',
        isEn
          ? 'Complete vehicle details (make, model, year 2012+, color, plate)'
          : 'أكمل بيانات المركبة (الماركة، الموديل، السنة 2012+، اللون، اللوحة)'
      );
      return;
    }
    const parsedOdo = parseInt(odometerKm || '0', 10);
    if (!Number.isFinite(parsedOdo) || parsedOdo < 0) {
      setOpenSections((p) => ({ ...p, vehicle: true }));
      triggerHaptic('error');
      onNotify('error', isEn ? 'Enter a valid odometer reading' : 'أدخل قراءة عداد صحيحة');
      return;
    }
    if (hasPendingChecks) {
      setOpenSections((p) => ({ ...p, checks: true }));
      triggerHaptic('error');
      onNotify(
        'error',
        isEn
          ? 'Mark every inspection item as Pass or Alert'
          : 'يرجى تحديد حالة كل بنود الفحص (سليم أو تنبيه)'
      );
      return;
    }
    if (hasEmptyAlertNotes) {
      setOpenSections((p) => ({ ...p, checks: true }));
      triggerHaptic('error');
      onNotify(
        'error',
        isEn
          ? 'Write a note for every item marked as Alert'
          : 'يرجى كتابة ملاحظة لكل بند تم اختيار (تنبيه) له'
      );
      return;
    }
    if (missing.invoiceNumber) {
      setOpenSections((p) => ({ ...p, centerWork: true }));
      triggerHaptic('error');
      onNotify(
        'error',
        isEn
          ? 'Invoice number is required for performed center services / issued invoice'
          : 'إدخال رقم الفاتورة إلزامي عند تنفيذ خدمات أو إصدار فاتورة للكابتن'
      );
      return;
    }
    if (!verdict) {
      setOpenSections((p) => ({ ...p, verdict: true }));
      triggerHaptic('error');
      onNotify('error', isEn ? 'Select final verdict' : 'اختر التقييم الفني النهائي');
      return;
    }

    const finalizedChecks: InspectionCheckItem[] = checks.map((c) => ({
      ...c,
      status: c.status === 'note' ? 'note' : 'pass',
    }));

    const parsedInvAmount = parseFloat(invoiceAmount);
    const centerWorkPayload: CenterWorkReport = canRecordServices
      ? {
          services_done: selectedServices,
          custom_service: customService.trim() || undefined,
          invoice_issued: invoiceIssued,
          invoice_number: invoiceIssued ? invoiceNumber.trim() : undefined,
          invoice_amount:
            invoiceIssued && Number.isFinite(parsedInvAmount) && parsedInvAmount > 0
              ? parsedInvAmount
              : null,
        }
      : {
          services_done: [],
          invoice_issued: false,
          invoice_amount: null,
        };

    setSubmitting(true);
    try {
      const created = await portalService.submitInspection({
        partner_id: user.linked_partner_id,
        branch_id: activeBranch?.id || null,
        submitted_by_user_id: user.id,
        submitted_by_name: user.display_name,
        captain_name: captainName,
        captain_phone: captainPhone,
        captain_national_id: null,
        plate_number: plateNumber,
        vehicle_make: resolvedMake,
        vehicle_model: resolvedModel,
        vehicle_year: parsedYearNum,
        vehicle_color: vehicleColor,
        odometer_km: parsedOdo,
        vehicle_category: vehicleCategory,
        checks: finalizedChecks,
        verdict,
        technician_notes: technicianNotes || null,
        center_work: centerWorkPayload,
        photos: canUploadPhotos ? Object.values(photos) : [],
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

  const activePopupItem = popupCheckKey
    ? checks.find((c) => c.key === popupCheckKey) || null
    : null;
  const activePopupOptions = popupCheckKey ? CHECK_PRESET_OPTIONS[popupCheckKey] || [] : [];

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        {/* Compact Receipt Header (Active Branch from Profile) + Live Progress Bar */}
        <div className="app-card rounded-2xl px-3.5 py-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11.5px]">
            <span
              className="inline-flex items-center gap-1.5 font-semibold min-w-0"
              style={{ color: 'var(--app-text)' }}
            >
              <MapPin
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: 'var(--app-primary)' }}
              />
              <span className="truncate">
                {activeBranch
                  ? `${activeBranch.branch_name}${activeBranch.area ? ` · ${activeBranch.area}` : ''}`
                  : isEn
                    ? 'Main Branch'
                    : 'الفرع الرئيسي'}
              </span>
            </span>
            <span
              className="inline-flex items-center gap-1.5 font-bold tabular-nums shrink-0"
              style={{
                color:
                  completedSections === totalSections
                    ? 'var(--app-success-text)'
                    : 'var(--app-heading)',
              }}
            >
              <span>{completedSections}/{totalSections}</span>
              <span
                className="text-[10.5px] font-semibold"
                style={{ color: 'var(--app-muted)' }}
              >
                ({progressPct}%)
              </span>
            </span>
          </div>
          <div
            className="h-2 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--app-surface-2)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${progressPct}%`,
                backgroundColor:
                  completedSections === totalSections
                    ? 'var(--app-success)'
                    : 'var(--app-primary)',
              }}
            />
          </div>
        </div>

        {/* 1. Captain info (Name + Phone only) */}
        <section className={`${baseCardClass} ${captainComplete ? 'card-completed' : ''}`}>
          <SectionHeader
            title={isEn ? 'Captain Details' : 'بيانات الكابتن'}
            complete={captainComplete}
            counter={`${captainDoneCount}/2`}
            open={openSections.captain}
            onToggle={() => toggleSection('captain')}
          />
          {openSections.captain && (
            <div className="p-3.5 grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelClass}>{isEn ? 'Captain Name *' : 'اسم الكابتن *'}</label>
                <input
                  type="text"
                  value={captainName}
                  onChange={(e) => {
                    setCaptainName(e.target.value);
                    if (invalidFields.captainName)
                      setInvalidFields((p) => ({ ...p, captainName: false }));
                  }}
                  placeholder={isEn ? 'Full name' : 'الاسم الثلاثي'}
                  className={`${inputBaseClass} ${
                    invalidFields.captainName ? 'input-error-glow' : ''
                  }`}
                />
              </div>
              <div>
                <label className={labelClass}>{isEn ? 'Phone *' : 'رقم الهاتف *'}</label>
                <input
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={captainPhone}
                  onChange={(e) => {
                    setCaptainPhone(e.target.value);
                    if (invalidFields.captainPhone)
                      setInvalidFields((p) => ({ ...p, captainPhone: false }));
                  }}
                  placeholder="01XXXXXXXXX"
                  className={`${inputBaseClass} text-start tabular-nums ${
                    invalidFields.captainPhone ? 'input-error-glow' : ''
                  }`}
                />
              </div>
            </div>
          )}
        </section>

        {/* 2. Vehicle info (50 makes, cascading models, 2012+ year, 20 colors) */}
        <section className={`${baseCardClass} ${vehicleComplete ? 'card-completed' : ''}`}>
          <SectionHeader
            title={isEn ? 'Vehicle Details' : 'بيانات السيارة'}
            complete={vehicleComplete}
            counter={`${vehicleDoneCount}/5`}
            open={openSections.vehicle}
            onToggle={() => toggleSection('vehicle')}
          />
          {openSections.vehicle && (
            <div className="p-3.5 grid grid-cols-2 gap-2.5">
            <div>
              <label className={labelClass}>{isEn ? 'Make *' : 'الماركة *'}</label>
              <select
                value={selectedMakeId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedMakeId(id);
                  setSelectedModelVal(id === OTHER_OPTION ? OTHER_OPTION : '');
                  setCustomMake('');
                  setCustomModel('');
                  if (invalidFields.vehicleMake)
                    setInvalidFields((p) => ({ ...p, vehicleMake: false }));
                  if (invalidFields.vehicleModel)
                    setInvalidFields((p) => ({ ...p, vehicleModel: false }));
                }}
                className={`${inputBaseClass} ${
                  invalidFields.vehicleMake
                    ? 'input-error-glow' : ''
                }`}
              >
                <option value="">{isEn ? 'Select make...' : 'اختر الماركة...'}</option>
                {VEHICLE_MAKES.map((make) => (
                  <option key={make.id} value={make.id}>
                    {isEn ? make.en : make.ar}
                  </option>
                ))}
                <option value={OTHER_OPTION}>{isEn ? 'Other make...' : 'ماركة أخرى...'}</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>{isEn ? 'Model *' : 'الموديل *'}</label>
              <select
                value={selectedModelVal}
                disabled={!selectedMakeId || selectedMakeId === OTHER_OPTION}
                onChange={(e) => {
                  setSelectedModelVal(e.target.value);
                  setCustomModel('');
                  if (invalidFields.vehicleModel)
                    setInvalidFields((p) => ({ ...p, vehicleModel: false }));
                }}
                className={`${inputBaseClass} disabled:opacity-60 ${
                  invalidFields.vehicleModel
                    ? 'input-error-glow' : ''
                }`}
              >
                <option value="">
                  {selectedMakeId
                    ? isEn
                      ? 'Select model...'
                      : 'اختر الموديل...'
                    : isEn
                      ? 'Select make first'
                      : 'اختر الماركة أولاً'}
                </option>
                {selectedMakeObj?.models.map((m) => {
                  const val = isEn ? m.en : m.ar;
                  return (
                    <option key={m.en} value={val}>
                      {val}
                    </option>
                  );
                })}
                {selectedMakeId && (
                  <option value={OTHER_OPTION}>
                    {isEn ? 'Other model...' : 'موديل آخر...'}
                  </option>
                )}
              </select>
            </div>

            {selectedMakeId === OTHER_OPTION && (
              <div>
                <label className={labelClass}>{isEn ? 'Enter Make *' : 'اكتب الماركة *'}</label>
                <input
                  type="text"
                  value={customMake}
                  onChange={(e) => {
                    setCustomMake(e.target.value);
                    if (invalidFields.vehicleMake)
                      setInvalidFields((p) => ({ ...p, vehicleMake: false }));
                  }}
                  placeholder={isEn ? 'Make name' : 'اسم الماركة'}
                  className={`${inputBaseClass} ${
                    invalidFields.vehicleMake
                      ? 'input-error-glow' : ''
                  }`}
                />
              </div>
            )}

            {(selectedModelVal === OTHER_OPTION || selectedMakeId === OTHER_OPTION) && (
              <div className={selectedMakeId === OTHER_OPTION ? '' : 'col-span-2'}>
                <label className={labelClass}>
                  {isEn ? 'Enter Model *' : 'اكتب الموديل *'}
                </label>
                <input
                  type="text"
                  value={customModel}
                  onChange={(e) => {
                    setCustomModel(e.target.value);
                    if (invalidFields.vehicleModel)
                      setInvalidFields((p) => ({ ...p, vehicleModel: false }));
                  }}
                  placeholder={isEn ? 'Model name' : 'اسم الموديل'}
                  className={`${inputBaseClass} ${
                    invalidFields.vehicleModel
                      ? 'input-error-glow' : ''
                  }`}
                />
              </div>
            )}

            <div>
              <label className={labelClass}>
                {isEn ? `Year (${MIN_VEHICLE_YEAR}+) *` : `سنة الصنع (${MIN_VEHICLE_YEAR}+) *`}
              </label>
              <select
                value={vehicleYear}
                onChange={(e) => {
                  setVehicleYear(e.target.value);
                  if (invalidFields.vehicleYear)
                    setInvalidFields((p) => ({ ...p, vehicleYear: false }));
                }}
                className={`${inputBaseClass} tabular-nums ${
                  invalidFields.vehicleYear
                    ? 'input-error-glow' : ''
                }`}
              >
                <option value="">{isEn ? 'Select year...' : 'اختر السنة...'}</option>
                {VEHICLE_YEARS.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>{isEn ? 'Color *' : 'اللون *'}</label>
              <select
                value={vehicleColor}
                onChange={(e) => {
                  setVehicleColor(e.target.value);
                  if (invalidFields.vehicleColor)
                    setInvalidFields((p) => ({ ...p, vehicleColor: false }));
                }}
                className={`${inputBaseClass} ${
                  invalidFields.vehicleColor
                    ? 'input-error-glow' : ''
                }`}
              >
                <option value="">{isEn ? 'Select color...' : 'اختر اللون...'}</option>
                {VEHICLE_COLORS.map((c) => {
                  const val = isEn ? c.en : c.ar;
                  return (
                    <option key={c.en} value={val}>
                      {val}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className={labelClass}>{isEn ? 'Plate Number *' : 'رقم اللوحة *'}</label>
              <input
                type="text"
                value={plateNumber}
                onChange={(e) => {
                  setPlateNumber(e.target.value);
                  if (invalidFields.plateNumber)
                    setInvalidFields((p) => ({ ...p, plateNumber: false }));
                }}
                placeholder={isEn ? 'ABC 1234' : 'أ ب ج 1234'}
                className={`${inputBaseClass} ${
                  invalidFields.plateNumber
                    ? 'input-error-glow' : ''
                }`}
              />
            </div>

            <div>
              <label className={labelClass}>{isEn ? 'Category' : 'فئة المركبة'}</label>
              <select
                value={vehicleCategory}
                onChange={(e) => setVehicleCategory(e.target.value as VehicleCategory)}
                className={inputBaseClass}
              >
                {VEHICLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {getVehicleCategoryLabel(cat, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-2">
              <label className={labelClass}>{isEn ? 'Odometer (km)' : 'قراءة العداد (كم)'}</label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={odometerKm}
                onChange={(e) => setOdometerKm(e.target.value)}
                placeholder="45000"
                className={`${inputBaseClass} tabular-nums`}
              />
            </div>
            </div>
          )}
        </section>

        {/* 3. Detailed Technical Table: Two-dot selector (سليم / تنبيه) + % Stepper + Conditional Inline Textbox */}
        <section className={`${baseCardClass} ${checksComplete ? 'card-completed' : ''}`}>
          <SectionHeader
            title={isEn ? 'Detailed Inspection Table' : 'جدول الفحص التفصيلي'}
            complete={checksComplete}
            counter={`${completedChecksCount}/${checks.length}`}
            open={openSections.checks}
            onToggle={() => toggleSection('checks')}
          />

          {openSections.checks && (
            <div className="px-3.5 py-2 divide-y" style={{ borderColor: 'var(--app-border)' }}>
              {checks.map((item, idx) => {
                const scoreVal = typeof item.score === 'number' ? item.score : 90;
                const isPass = item.status === 'pass';
                const isNote = item.status === 'note';
                const hasError = Boolean(invalidFields[`check_${item.key}`]);
                const selectedCount = item.selected_notes?.length || 0;
                return (
                  <div
                    key={item.key}
                    className={`py-3 first:pt-1 last:pb-0.5 space-y-2 ${
                      hasError ? 'rounded-xl px-2' : ''
                    }`}
                    style={{
                      borderColor: 'var(--app-border)',
                      backgroundColor: hasError ? 'var(--app-danger-soft)' : undefined,
                    }}
                  >
                    {/* Line 1: Full check title without truncation */}
                    <div
                      className="text-[13px] font-semibold leading-snug"
                      style={{ color: 'var(--app-heading)' }}
                    >
                      {idx + 1}. {getCheckItemLabel(item, lang)}
                    </div>

                    {/* Line 2: Two radio-dot choices (Pass / Alert) + % stepper */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setCheckStatus(item.key, 'pass')}
                          aria-pressed={isPass}
                          className="min-h-[36px] px-3 rounded-xl border text-[11.5px] font-bold inline-flex items-center gap-1.5 transition-all active:scale-[0.97]"
                          style={
                            isPass
                              ? {
                                  backgroundColor: 'var(--app-success)',
                                  borderColor: 'var(--app-success)',
                                  color: '#FFFFFF',
                                }
                              : {
                                  backgroundColor: 'var(--app-input-bg)',
                                  borderColor:
                                    hasError && item.status === 'pending'
                                      ? 'var(--app-danger-border)'
                                      : 'var(--app-border-strong)',
                                  color: 'var(--app-text)',
                                }
                          }
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border-2 inline-flex items-center justify-center shrink-0 transition-colors"
                            style={{
                              borderColor: isPass ? '#FFFFFF' : 'var(--app-muted-2)',
                              backgroundColor: isPass ? 'rgba(255,255,255,0.22)' : 'transparent',
                            }}
                          >
                            {isPass && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <span>{isEn ? 'Pass' : 'سليم'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCheckStatus(item.key, 'note')}
                          aria-pressed={isNote}
                          className="min-h-[36px] px-3 rounded-xl border text-[11.5px] font-bold inline-flex items-center gap-1.5 transition-all active:scale-[0.97]"
                          style={
                            isNote
                              ? {
                                  backgroundColor: 'var(--app-warning-soft)',
                                  borderColor: 'var(--app-warning-border)',
                                  color: 'var(--app-warning-text)',
                                }
                              : {
                                  backgroundColor: 'var(--app-input-bg)',
                                  borderColor:
                                    hasError && item.status === 'pending'
                                      ? 'var(--app-danger-border)'
                                      : 'var(--app-border-strong)',
                                  color: 'var(--app-text)',
                                }
                          }
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border-2 inline-flex items-center justify-center shrink-0 transition-colors"
                            style={{
                              borderColor: isNote ? 'var(--app-warning)' : 'var(--app-muted-2)',
                              backgroundColor: isNote ? 'var(--app-warning-soft)' : 'transparent',
                            }}
                          >
                            {isNote && (
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: 'var(--app-warning)' }}
                              />
                            )}
                          </span>
                          <span>{isEn ? 'Alert' : 'تنبيه'}</span>
                        </button>
                      </div>

                      <div
                        dir="ltr"
                        className="inline-flex items-center rounded-xl border overflow-hidden shrink-0"
                        style={{
                          borderColor: 'var(--app-border-strong)',
                          backgroundColor: 'var(--app-input-bg)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => stepCheckScore(item.key, -5)}
                          aria-label={isEn ? 'Decrease percentage' : 'إنقاص النسبة'}
                          className="w-8 h-[36px] inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 active:scale-95"
                          style={{ color: 'var(--app-text)' }}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <div className="inline-flex items-center px-1">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={100}
                            value={scoreVal}
                            onChange={(e) => {
                              const n = parseInt(e.target.value, 10);
                              updateCheckScore(item.key, Number.isFinite(n) ? n : 0);
                            }}
                            aria-label={`${getCheckItemLabel(item, lang)} %`}
                            className="w-8 bg-transparent text-center text-xs font-bold tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            style={{ color: 'var(--app-heading)' }}
                          />
                          <span
                            className="text-[10px] font-semibold"
                            style={{ color: 'var(--app-muted)' }}
                          >
                            %
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => stepCheckScore(item.key, 5)}
                          aria-label={isEn ? 'Increase percentage' : 'زيادة النسبة'}
                          className="w-8 h-[36px] inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 active:scale-95"
                          style={{ color: 'var(--app-text)' }}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Line 3: Inline textbox shown ONLY when Alert ("تنبيه") is selected */}
                    {isNote && (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => updateInlineCheckNote(item.key, e.target.value)}
                          placeholder={
                            isEn ? 'Write alert details...' : 'اكتب ملاحظة التنبيه هنا...'
                          }
                          className={`app-input flex-1 min-w-0 min-h-[40px] px-3 rounded-xl text-xs ${
                            hasError ? 'input-error-glow' : ''
                          }`}
                          style={
                            hasError
                              ? undefined
                              : { borderColor: 'var(--app-warning-border)' }
                          }
                        />
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('select');
                            setPopupCheckKey((prev) => (prev === item.key ? null : item.key));
                          }}
                          className="min-h-[40px] px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition-opacity hover:opacity-90"
                          style={{
                            borderColor: 'var(--app-warning-border)',
                            backgroundColor: 'var(--app-warning-soft)',
                            color: 'var(--app-warning-text)',
                          }}
                        >
                          <span>
                            {selectedCount > 0
                              ? isEn
                                ? `Presets (${selectedCount})`
                                : `جاهز (${selectedCount})`
                              : isEn
                                ? 'Presets'
                                : 'جاهز'}
                          </span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. Photos (up to 4) */}
        {canUploadPhotos && (
          <section className={`${baseCardClass} ${photosComplete ? 'card-completed' : ''}`}>
          <SectionHeader
            title={isEn ? 'Vehicle Photos' : 'صور المركبة'}
            complete={photosComplete}
            counter={`${photosCount}/${PHOTO_SLOTS.length}`}
            open={openSections.photos}
            onToggle={() => toggleSection('photos')}
          />

          {openSections.photos && (
            <div className="p-3.5 grid grid-cols-2 gap-2.5">
              {PHOTO_SLOTS.map(({ slot, label }) => {
                const photo = photos[slot];
                const isCompressing = compressingSlot === slot;
                const slotLabel = getPhotoSlotLabel(slot, label, lang);
                return (
                  <div
                    key={slot}
                    className="rounded-xl border overflow-hidden transition-colors"
                    style={{
                      borderColor: photo ? 'var(--app-success-border)' : 'var(--app-border-strong)',
                      backgroundColor: 'var(--app-input-bg)',
                    }}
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
                            <div className="text-[11px] font-medium text-white truncate">
                              {slotLabel}
                            </div>
                            <div className="text-[10px] text-white/80 tabular-nums">
                              {photo.sizeKb} KB
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removePhoto(slot)}
                            className="min-w-[32px] min-h-[32px] rounded-lg bg-black/55 hover:bg-red-600 text-white inline-flex items-center justify-center shrink-0 transition-colors"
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
                        className="w-full aspect-[16/10] flex flex-col items-center justify-center gap-1 px-2 text-center hover:bg-black/5 dark:hover:bg-white/5 transition-colors disabled:opacity-60"
                      >
                        {isCompressing ? (
                          <Loader2
                            className="w-5 h-5 animate-spin"
                            style={{ color: 'var(--app-primary)' }}
                          />
                        ) : (
                          <Camera
                            className="w-5 h-5"
                            style={{ color: 'var(--app-primary)' }}
                          />
                        )}
                        <span
                          className="text-[11px] font-semibold leading-tight"
                          style={{ color: 'var(--app-heading)' }}
                        >
                          {slotLabel}
                        </span>
                        <span
                          className="text-[10px] inline-flex items-center gap-1"
                          style={{ color: 'var(--app-muted)' }}
                        >
                          <Upload className="w-2.5 h-2.5" />
                          {isEn ? 'Upload' : 'رفع صورة'}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
        )}

        {/* 5. Technician Notes (Collapsible optional card) */}
        <section
          className={`${baseCardClass} ${technicianNotes.trim().length > 0 ? 'card-completed' : ''}`}
        >
          <SectionHeader
            title={isEn ? 'Technician Notes (Optional)' : 'ملاحظات الفني (اختياري)'}
            complete={technicianNotes.trim().length > 0}
            counter={
              technicianNotes.trim().length > 0
                ? isEn
                  ? 'Added'
                  : 'تمت الإضافة'
                : undefined
            }
            open={openSections.notes}
            onToggle={() => toggleSection('notes')}
            showCircle={false}
          />
          {openSections.notes && (
            <div className="p-3.5">
              <textarea
                id="tech-notes"
                rows={2}
                value={technicianNotes}
                onChange={(e) => setTechnicianNotes(e.target.value)}
                placeholder={
                  isEn ? 'Additional notes...' : 'أي ملاحظات إضافية عن حالة السيارة...'
                }
                className="app-input w-full px-3 py-2.5 rounded-xl text-sm"
              />
            </div>
          )}
        </section>

        {/* 6. Services Performed by Center & Enforced Invoice Tracking */}
        {canRecordServices && (
          <section className={`${baseCardClass} ${centerWorkComplete ? 'card-completed' : ''}`}>
          <SectionHeader
            title={
              isEn
                ? 'Services Done at Center & Invoice'
                : 'الخدمات المنفذة بالمركز والفاتورة'
            }
            complete={centerWorkComplete}
            counter={
              hasAnyCenterService
                ? isEn
                  ? `${selectedServices.length + (customService.trim() ? 1 : 0)} svc`
                  : `${selectedServices.length + (customService.trim() ? 1 : 0)} خدمة`
                : invoiceChoice === 'none'
                  ? isEn
                    ? 'Inspect only'
                    : 'فحص فقط'
                  : undefined
            }
            open={openSections.centerWork}
            onToggle={() => toggleSection('centerWork')}
          />

          {openSections.centerWork && (
            <div className="p-3.5 space-y-3">
              {/* Quick Multi-Select Services Grid */}
              <div>
                <div
                  className="flex items-center gap-1.5 text-[11px] font-semibold mb-2"
                  style={{ color: 'var(--app-muted)' }}
                >
                  <Wrench
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: 'var(--app-primary)' }}
                  />
                  <span>
                    {isEn
                      ? 'Select any work/service done for the captain (optional):'
                      : 'اختر الأعمال أو الصيانة المنفذة للكابتن بالمركز (إن وجدت):'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {CENTER_SERVICE_OPTIONS.map((svc) => {
                    const active = selectedServices.includes(svc.id);
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => toggleCenterService(svc.id)}
                        className="min-h-[42px] px-2.5 py-2 rounded-xl border text-start text-[11px] font-semibold flex items-center gap-2 transition-all active:scale-[0.98]"
                        style={
                          active
                            ? {
                                borderColor: 'var(--app-primary)',
                                backgroundColor: 'var(--app-primary-soft)',
                                color: 'var(--app-heading)',
                              }
                            : {
                                borderColor: 'var(--app-border-strong)',
                                backgroundColor: 'var(--app-input-bg)',
                                color: 'var(--app-text)',
                              }
                        }
                      >
                        <span
                          className="w-4.5 h-4.5 rounded-md flex items-center justify-center shrink-0 border"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--app-primary)',
                                  borderColor: 'var(--app-primary)',
                                  color: 'var(--app-text-on-accent)',
                                }
                              : {
                                  borderColor: 'var(--app-muted-2)',
                                  backgroundColor: 'var(--app-surface)',
                                }
                          }
                        >
                          {active && <Check className="w-3 h-3" strokeWidth={3} />}
                        </span>
                        <span className="leading-snug">{isEn ? svc.en : svc.ar}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Service Input */}
              <div>
                <label className={labelClass}>
                  {isEn ? 'Other Service Performed (Optional)' : 'خدمة إضافية أخرى (اختياري)'}
                </label>
                <input
                  type="text"
                  value={customService}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomService(val);
                    if (val.trim().length > 0 || selectedServices.length > 0) {
                      setInvoiceChoice('issued');
                    }
                  }}
                  placeholder={
                    isEn ? 'e.g. Battery replacement or wiper blades' : 'مثال: تغيير بطارية أو مساحات'
                  }
                  className={inputBaseClass}
                />
              </div>

              {/* Invoice Toggle + Enforced Invoice Fields */}
              <div
                className="pt-2.5 border-t space-y-2.5"
                style={{ borderColor: 'var(--app-border)' }}
              >
                <div
                  className="flex items-center gap-1.5 text-[11px] font-bold"
                  style={{ color: 'var(--app-heading)' }}
                >
                  <Receipt
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: 'var(--app-primary)' }}
                  />
                  <span>
                    {isEn ? 'Was an invoice issued to the captain?' : 'هل تم إصدار فاتورة للكابتن؟'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={hasAnyCenterService}
                    onClick={() => {
                      triggerHaptic('select');
                      setInvoiceChoice('none');
                      if (invalidFields.invoiceNumber) {
                        setInvalidFields((p) => ({ ...p, invoiceNumber: false }));
                      }
                    }}
                    className="min-h-[42px] px-2.5 rounded-xl border text-[11px] font-bold transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                    style={
                      !invoiceIssued && invoiceChoice === 'none'
                        ? {
                            borderColor: 'var(--app-success)',
                            backgroundColor: 'var(--app-success)',
                            color: '#FFFFFF',
                          }
                        : {
                            borderColor: 'var(--app-border-strong)',
                            backgroundColor: 'var(--app-input-bg)',
                            color: 'var(--app-heading)',
                          }
                    }
                  >
                    {isEn ? 'No — Inspection Only' : 'لا — فحص فقط'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('select');
                      setInvoiceChoice('issued');
                    }}
                    className="min-h-[42px] px-2.5 rounded-xl border text-[11px] font-bold transition-colors"
                    style={
                      invoiceIssued
                        ? {
                            borderColor: 'var(--app-primary)',
                            backgroundColor: 'var(--app-primary)',
                            color: 'var(--app-text-on-accent)',
                          }
                        : {
                            borderColor: 'var(--app-border-strong)',
                            backgroundColor: 'var(--app-input-bg)',
                            color: 'var(--app-heading)',
                          }
                    }
                  >
                    {isEn ? 'Yes — Invoice Issued' : 'نعم — صدرت فاتورة'}
                  </button>
                </div>

                {hasAnyCenterService && (
                  <p
                    className="text-[11px] font-semibold rounded-xl px-3 py-2 leading-snug border"
                    style={{
                      color: 'var(--app-warning-text)',
                      backgroundColor: 'var(--app-warning-soft)',
                      borderColor: 'var(--app-warning-border)',
                    }}
                  >
                    {isEn
                      ? 'An invoice number is required whenever center services are performed.'
                      : 'إدخال رقم الفاتورة إلزامي طالما تم تنفيذ خدمات أو صيانة بالمركز.'}
                  </p>
                )}

                {invoiceIssued && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className={labelClass}>
                        {isEn ? 'Invoice Number *' : 'رقم الفاتورة *'}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={invoiceNumber}
                        onChange={(e) => {
                          setInvoiceNumber(e.target.value);
                          if (invalidFields.invoiceNumber) {
                            setInvalidFields((p) => ({ ...p, invoiceNumber: false }));
                          }
                        }}
                        placeholder="INV-1042"
                        className={`${inputBaseClass} text-start tabular-nums ${
                          invalidFields.invoiceNumber ? 'input-error-glow' : ''
                        }`}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>
                        {isEn ? 'Amount (EGP)' : 'إجمالي الفاتورة (ج.م)'}
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        dir="ltr"
                        value={invoiceAmount}
                        onChange={(e) => setInvoiceAmount(e.target.value)}
                        placeholder="450"
                        className={`${inputBaseClass} text-start tabular-nums`}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
        )}

        {/* 7. Final Verdict (Collapsible LAST card right before Submit button) */}
        <section
          className={`${baseCardClass} ${verdictComplete ? 'card-completed' : ''} ${
            invalidFields.verdict ? 'input-error-glow' : ''
          }`}
        >
          <SectionHeader
            title={isEn ? 'Final Technical Verdict' : 'التقييم الفني النهائي'}
            complete={verdictComplete}
            counter={verdictComplete ? '1/1' : '0/1'}
            open={openSections.verdict}
            onToggle={() => toggleSection('verdict')}
          />
          {openSections.verdict && (
            <div className="p-3.5 grid grid-cols-3 gap-2">
              {(['fit', 'conditional', 'unfit'] as InspectionVerdict[]).map((value) => {
                const active = verdict === value;
                const activeStyle =
                  value === 'fit'
                    ? {
                        backgroundColor: 'var(--app-success)',
                        borderColor: 'var(--app-success)',
                        color: '#FFFFFF',
                      }
                    : value === 'conditional'
                      ? {
                          backgroundColor: 'var(--app-warning-soft)',
                          borderColor: 'var(--app-warning-border)',
                          color: 'var(--app-warning-text)',
                        }
                      : {
                          backgroundColor: 'var(--app-danger)',
                          borderColor: 'var(--app-danger)',
                          color: '#FFFFFF',
                        };
                const activeAnim =
                  value === 'fit'
                    ? 'btn-neon-emerald'
                    : value === 'conditional'
                      ? 'btn-neon-amber'
                      : 'btn-neon-crimson';
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      triggerHaptic('select');
                      setVerdict(value);
                      if (invalidFields.verdict) setInvalidFields((p) => ({ ...p, verdict: false }));
                    }}
                    className={`min-h-[44px] px-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap truncate active:scale-[0.97] ${
                      active ? activeAnim : 'hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                    style={
                      active
                        ? activeStyle
                        : {
                            backgroundColor: 'var(--app-input-bg)',
                            borderColor: 'var(--app-border-strong)',
                            color: 'var(--app-heading)',
                          }
                    }
                  >
                    {value === 'fit' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                    {value === 'conditional' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                    {value === 'unfit' && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                    <span className="truncate">{getVerdictLabel(value, lang)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Final Submit Button right after Final Verdict */}
        <button
          type="submit"
          disabled={submitting}
          className={`w-full min-h-[48px] px-4 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-all active:scale-[0.99] ${
            completedSections === totalSections ? 'btn-neon-emerald' : 'btn-glow'
          }`}
          style={{
            backgroundColor:
              completedSections === totalSections
                ? 'var(--app-success)'
                : 'var(--app-primary)',
            color:
              completedSections === totalSections
                ? '#FFFFFF'
                : 'var(--app-text-on-accent)',
          }}
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{isEn ? 'Submit Inspection' : 'إرسال كشف الفحص'}</span>
        </button>
      </form>

      {/* Multi-Select Preset Advisories Popup Sheet */}
      <BottomSheet
        open={Boolean(activePopupItem)}
        onClose={() => setPopupCheckKey(null)}
        title={activePopupItem ? getCheckItemLabel(activePopupItem, lang) : ''}
        subtitle={
          activePopupItem
            ? isEn
              ? `Condition: ${activePopupItem.score ?? 90}% · Multi-select advisories`
              : `النسبة: ${activePopupItem.score ?? 90}% · اختيار متعدد للتنبيهات`
            : undefined
        }
        maxWidthClass="max-w-lg"
        footer={
          activePopupItem ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCheckStatus(activePopupItem.key, 'pass')}
                className="min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90"
                style={{
                  borderColor: 'var(--app-success-border)',
                  backgroundColor: 'var(--app-success-soft)',
                  color: 'var(--app-success-text)',
                }}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isEn ? 'Mark Pass' : 'تحديد كسليم'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPopupCheckKey(null)}
                className="min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center transition-opacity hover:opacity-95"
                style={{
                  backgroundColor: 'var(--app-primary)',
                  color: 'var(--app-text-on-accent)',
                }}
              >
                {isEn ? 'Done' : 'تم — حفظ'}
              </button>
            </div>
          ) : undefined
        }
      >
        {activePopupItem && (
          <div className="space-y-3">
            <div className="space-y-2">
              {activePopupOptions.map((opt) => {
                const checked = (activePopupItem.selected_notes || []).includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => togglePresetOption(activePopupItem.key, opt.id)}
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-start flex items-center gap-2.5 transition-colors"
                    style={
                      checked
                        ? {
                            borderColor: 'var(--app-warning-border)',
                            backgroundColor: 'var(--app-warning-soft)',
                            color: 'var(--app-heading)',
                          }
                        : {
                            borderColor: 'var(--app-border)',
                            backgroundColor: 'var(--app-input-bg)',
                            color: 'var(--app-text)',
                          }
                    }
                  >
                    <span
                      className="w-5 h-5 rounded-md border inline-flex items-center justify-center shrink-0 transition-colors"
                      style={
                        checked
                          ? {
                              backgroundColor: 'var(--app-warning)',
                              borderColor: 'var(--app-warning)',
                              color: '#FFFFFF',
                            }
                          : {
                              borderColor: 'var(--app-muted-2)',
                              backgroundColor: 'var(--app-surface)',
                            }
                      }
                    >
                      {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </span>
                    <span className="text-xs font-semibold leading-snug">
                      {isEn ? opt.en : opt.ar}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2.5 border-t" style={{ borderColor: 'var(--app-border)' }}>
              <label className={labelClass}>
                {isEn ? 'Alert Note Text' : 'نص التنبيه'}
              </label>
              <input
                type="text"
                value={activePopupItem.note}
                onChange={(e) => updateInlineCheckNote(activePopupItem.key, e.target.value)}
                placeholder={isEn ? 'Type custom remark...' : 'اكتب أو عدّل نص التنبيه...'}
                className={inputBaseClass}
              />
            </div>
          </div>
        )}
      </BottomSheet>
    </>
  );
}

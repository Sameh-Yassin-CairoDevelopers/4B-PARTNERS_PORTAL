import { KeyRound, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { portalService } from '../../lib/portalService.ts';

interface PasswordChangeFormProps {
  userId: string;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

export function PasswordChangeForm({ userId, onSuccess, onError }: PasswordChangeFormProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      onError('أدخل كلمة المرور الحالية');
      return;
    }
    if (newPassword.trim().length < 6) {
      onError('كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف');
      return;
    }
    if (newPassword !== confirmPassword) {
      onError('كلمتا المرور غير متطابقتين');
      return;
    }

    setSaving(true);
    try {
      const ok = await portalService.changePassword(userId, newPassword, {
        currentPassword,
        mustChangeAfter: false,
      });
      if (!ok) {
        onError('كلمة المرور الحالية غير صحيحة');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onSuccess('تم تحديث كلمة المرور بنجاح');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
          كلمة المرور الحالية
        </label>
        <input
          type="password"
          dir="ltr"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-right focus:outline-none focus:ring-2 focus:ring-[#07558B]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            كلمة المرور الجديدة
          </label>
          <input
            type="password"
            dir="ltr"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="6 أحرف على الأقل"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-right focus:outline-none focus:ring-2 focus:ring-[#07558B]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            تأكيد كلمة المرور
          </label>
          <input
            type="password"
            dir="ltr"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-right focus:outline-none focus:ring-2 focus:ring-[#07558B]"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#062F4A] hover:bg-[#07558B] dark:bg-[#07558B] dark:hover:bg-[#0969AB] text-white text-sm font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
        <span>تغيير كلمة المرور</span>
      </button>
    </form>
  );
}

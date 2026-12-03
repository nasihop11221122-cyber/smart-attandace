import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { AlertTriangle, Calendar, Database, Layers, Loader2, Trash2, X } from 'lucide-react';
import api from '../api/axios';
import PasswordInput from './PasswordInput';

const SCOPES = [
  { id: 'all', label: 'All History', icon: Database, hint: 'Full year / demo reset' },
  { id: 'class', label: 'By Class', icon: Layers, hint: 'One class only' },
  { id: 'beforeDate', label: 'Up To Date', icon: Calendar, hint: 'Archive older days' },
];

const yesterdayOrToday = () => new Date().toLocaleDateString('en-CA');

/**
 * Shared confirmation modal for clearing attendance history in Principal (school)
 * and Admin (college/online) panels. Re-authenticates with account password.
 */
export default function ClearHistoryModal({ mode = 'school', classes = [], onClose, onCleared }) {
  const isCollege = mode === 'college';
  const basePath = isCollege ? '/admin/history' : '/principal/history';

  const [scope, setScope] = useState('all');
  const [selectedClass, setSelectedClass] = useState(classes[0]?.id || '');
  const [beforeDate, setBeforeDate] = useState(yesterdayOrToday());
  const [resetCourseDates, setResetCourseDates] = useState(true);
  const [password, setPassword] = useState('');
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canPreview =
    scope === 'all' ||
    (scope === 'class' && Boolean(selectedClass)) ||
    (scope === 'beforeDate' && Boolean(beforeDate));

  useEffect(() => {
    if (!canPreview) {
      setPreview(null);
      return undefined;
    }

    let active = true;
    setLoadingPreview(true);
    const params = { scope };
    if (scope === 'class') {
      if (isCollege) params.classId = selectedClass;
      else params.className = selectedClass;
    }
    if (scope === 'beforeDate') {
      params.beforeDate = beforeDate;
    }

    api
      .get(`${basePath}/clear-preview`, { params })
      .then((res) => {
        if (active) setPreview(res.data);
      })
      .catch(() => {
        if (active) setPreview(null);
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
    };
  }, [basePath, beforeDate, canPreview, isCollege, scope, selectedClass]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password) {
      toast.error('Please enter your password to confirm');
      return;
    }
    if (scope === 'class' && !selectedClass) {
      toast.error('Please select a class');
      return;
    }

    const payload = { scope, password };
    if (scope === 'class') {
      if (isCollege) payload.classId = selectedClass;
      else payload.className = selectedClass;
    }
    if (scope === 'beforeDate') {
      payload.beforeDate = beforeDate;
    }
    if (isCollege) {
      payload.resetCourseDates = resetCourseDates;
    }

    setSubmitting(true);
    try {
      const res = await api.post(`${basePath}/clear`, payload);
      toast.success(res.data?.message || 'Attendance history cleared');
      onCleared?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not clear attendance history');
    } finally {
      setSubmitting(false);
    }
  };

  const previewSummary = () => {
    if (loadingPreview) return 'Counting matching records…';
    if (!preview) return 'Select an option to preview affected records.';
    if (isCollege) {
      return `${preview.requestCount} online attendance record(s) will be permanently deleted.`;
    }
    return `${preview.attendanceCount} submitted attendance day(s) and ${preview.draftCount} draft(s) will be permanently deleted.`;
  };

  const hasRecords = (preview?.totalCount ?? 0) > 0;
  const canSubmit = !submitting && password.length > 0 && (hasRecords || (isCollege && resetCourseDates));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1f2a] shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400">
              <Trash2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Clear Attendance History
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                End-of-year or demo cleanup. Student accounts are kept intact.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Backup reminder */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Tip:</strong> Download your Excel or PDF report before clearing history. Deleted attendance logs cannot be recovered.
            </p>
          </div>

          {/* Scope selector */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Select What To Clear
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {SCOPES.map((item) => {
                const Icon = item.icon;
                const active = scope === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setScope(item.id)}
                    className={`flex flex-row items-center gap-3 rounded-xl border p-3 text-left transition cursor-pointer sm:flex-col sm:justify-center sm:gap-0 sm:text-center ${
                      active
                        ? 'border-red-500 bg-red-50/70 text-red-700 dark:border-red-500/70 dark:bg-red-950/40 dark:text-red-300 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 sm:mb-1.5" />
                    <div className="min-w-0">
                      <span className="block text-xs font-bold">{item.label}</span>
                      <span className="mt-0.5 block text-[10px] opacity-75">{item.hint}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conditional target input */}
          {scope === 'class' && (
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Target Class
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm font-medium normal-case text-slate-800 dark:text-white outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
              >
                {classes.length === 0 ? (
                  <option value="">No classes available</option>
                ) : (
                  classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))
                )}
              </select>
            </label>
          )}

          {scope === 'beforeDate' && (
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Clear Records On Or Before Date
              <input
                type="date"
                value={beforeDate}
                max={yesterdayOrToday()}
                onChange={(e) => setBeforeDate(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm font-medium normal-case text-slate-800 dark:text-white outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
              />
            </label>
          )}

          {/* College safety toggle */}
          {isCollege && (
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={resetCourseDates}
                onChange={(e) => setResetCourseDates(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-teal-600"
              />
              <span>
                <strong>Reset active course start dates</strong> — prevents cleared lecture days from showing up as Absent.
              </span>
            </label>
          )}

          {/* Live impact count */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              hasRecords
                ? 'border-red-200 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400'
            }`}
          >
            {previewSummary()}
          </div>

          {/* Password confirmation */}
          <div className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span className="mb-1.5 block">Enter Your Password To Confirm</span>
            <PasswordInput
              name="confirmPassword"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60 sm:w-auto sm:py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer shadow-sm sm:w-auto sm:py-2"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              <span>{submitting ? 'Clearing…' : 'Delete History'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

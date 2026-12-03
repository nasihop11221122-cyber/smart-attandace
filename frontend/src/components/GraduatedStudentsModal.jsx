import { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  X,
  Award,
  Download,
  Search,
  CheckCircle,
  GraduationCap,
  Loader2,
  ExternalLink,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import api from '../api/axios';
import { useSystem } from '../context/SystemContext';
import { generateStudentCertificate } from '../utils/generateCertificate';

export default function GraduatedStudentsModal({ type = 'online', onClose }) {
  const { instituteName } = useSystem();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [confirmTarget, setConfirmTarget] = useState(null); // { ids: string[], label: string }
  const [deleting, setDeleting] = useState(false);

  const baseEndpoint = type === 'online' ? '/admin/students/graduated' : '/teacher/students/graduated';

  useEffect(() => {
    let active = true;

    api
      .get(baseEndpoint)
      .then((res) => {
        if (active) setStudents(res.data?.students || []);
      })
      .catch((err) => {
        if (active) toast.error(err.response?.data?.message || 'Failed to load graduated students');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [baseEndpoint]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        String(s.rollNo || '').toLowerCase().includes(q) ||
        String(s.certificateId || '').toLowerCase().includes(q) ||
        String(s.program || s.className || '').toLowerCase().includes(q)
    );
  }, [students, query]);

  const allVisibleSelected =
    visible.length > 0 && visible.every((s) => selectedIds.has(s.id));

  const toggleOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visible.forEach((s) => next.delete(s.id));
      } else {
        visible.forEach((s) => next.add(s.id));
      }
      return next;
    });
  };

  const handleDownload = async (student) => {
    setDownloadingId(student.id);
    try {
      await generateStudentCertificate(student, student.instituteName || instituteName);
      toast.success(`Certificate downloaded for ${student.name}!`);
    } catch (err) {
      console.error('Certificate generation error:', err);
      toast.error(err?.message || err?.toString() || 'Could not generate PDF certificate');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmTarget || confirmTarget.ids.length === 0) return;

    const idsToDelete = confirmTarget.ids;
    setDeleting(true);
    try {
      const res =
        idsToDelete.length === 1
          ? await api.delete(`${baseEndpoint}/${encodeURIComponent(idsToDelete[0])}`)
          : await api.post(`${baseEndpoint}/delete`, { studentIds: idsToDelete });

      const removedSet = new Set(idsToDelete);
      setStudents((prev) => prev.filter((s) => !removedSet.has(s.id)));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        idsToDelete.forEach((id) => next.delete(id));
        return next;
      });
      setConfirmTarget(null);
      toast.success(res.data?.message || 'Graduated student record deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete graduated record(s)');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1f2a] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                <span>Pass-Out Alumni &amp; Official Certificates</span>
                <span className="rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 px-2 py-0.5 text-xs font-bold border border-teal-200/50 dark:border-teal-800/50">
                  {students.length} Graduated
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Download QR-verifiable PDF certificates or safely clean up old alumni records.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter & Bulk Delete Bar */}
        <div className="px-4 sm:px-6 pt-4 pb-2 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by student name, roll number, or certificate ID..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1f2a] pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition shadow-sm"
            />
          </div>

          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={() =>
                setConfirmTarget({
                  ids: Array.from(selectedIds),
                  label: `${selectedIds.size} selected graduated student${selectedIds.size > 1 ? 's' : ''}`,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60 transition cursor-pointer shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Selected ({selectedIds.size})</span>
            </button>
          )}
        </div>

        {/* Safe In-Modal Delete Confirmation */}
        {confirmTarget && (
          <div className="mx-4 sm:mx-6 mt-1 mb-2 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/90 dark:bg-red-950/40 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-xs text-red-900 dark:text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                <div>
                  <p className="font-bold">
                    Permanently delete {confirmTarget.label}?
                  </p>
                  <p className="mt-0.5 text-red-700/90 dark:text-red-300/90">
                    The student record &amp; heavy data will be deleted to keep the system light, while their Certificate ID stays in the Official Registry so QR verification continues to work.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmTarget(null)}
                  disabled={deleting}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer disabled:opacity-60"
                >
                  {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  <span>{deleting ? 'Deleting…' : 'Confirm Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
              <span>Loading graduated records…</span>
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center">
              <Award className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                {query ? 'No matching graduated students found' : 'No students have been passed out yet'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                When you pass out a terminal class (10th grade, 12th grade, or 8th semester), records will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1f2a] shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 uppercase font-semibold">
                    <tr>
                      <th className="w-10 px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleAllVisible}
                          aria-label="Select all visible graduated students"
                          className="h-4 w-4 rounded accent-teal-600 cursor-pointer"
                        />
                      </th>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Roll No</th>
                      <th className="px-4 py-3">Program / Class</th>
                      <th className="px-4 py-3">Attendance</th>
                      <th className="px-4 py-3">Certificate ID</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                    {visible.map((s) => {
                      const low = (s.attendancePercent ?? 0) < 75;
                      const checked = selectedIds.has(s.id);
                      return (
                        <tr
                          key={s.id}
                          className={`transition ${
                            checked
                              ? 'bg-red-50/30 dark:bg-red-950/15'
                              : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="px-3 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOne(s.id)}
                              aria-label={`Select ${s.name}`}
                              className="h-4 w-4 rounded accent-teal-600 cursor-pointer"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900 dark:text-white">{s.name}</p>
                            {s.fatherName && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                S/D of {s.fatherName}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 font-semibold text-teal-700 dark:text-teal-300">
                            #{s.rollNo}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-block rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-medium">
                              {s.program || s.className} {s.semester ? `· ${s.semester}` : ''}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 font-bold ${
                                low
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              <CheckCircle className="h-3 w-3" /> {s.attendancePercent}%
                            </span>
                            {s.totalDays > 0 && (
                              <p className="text-[10px] text-slate-400">
                                {s.presentDays}/{s.totalDays} days
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {s.certificateId}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <a
                                href={`/verify-certificate/${encodeURIComponent(s.certificateId)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Verify certificate online"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                              >
                                <ExternalLink className="h-3 w-3" />
                                <span>Verify</span>
                              </a>
                              <button
                                onClick={() => handleDownload(s)}
                                disabled={downloadingId === s.id}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 px-2.5 py-1.5 font-bold transition shadow-xs cursor-pointer disabled:opacity-60"
                              >
                                {downloadingId === s.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Download className="h-3.5 w-3.5" />
                                )}
                                <span>PDF</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmTarget({
                                    ids: [s.id],
                                    label: `${s.name} (#${s.rollNo})`,
                                  })
                                }
                                title={`Delete ${s.name}`}
                                aria-label={`Delete ${s.name}`}
                                className="grid h-7 w-7 place-items-center rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800/80 px-4 sm:px-6 py-3.5 bg-slate-50/50 dark:bg-slate-900/50 text-xs text-slate-500">
          <p>QR-Verified Official Registry Standard (ISO A4 Landscape)</p>
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

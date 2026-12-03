import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import api from '../api/axios';

export default function VerifyCertificate() {
  const { certId: urlCertId } = useParams();
  const navigate = useNavigate();

  const [input, setInput] = useState(urlCertId || '');
  const [loading, setLoading] = useState(Boolean(urlCertId));
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const runVerify = useCallback(async (idToCheck) => {
    const clean = String(idToCheck || '').trim().toUpperCase();
    if (!clean) return;

    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await api.get(`/public/certificate/${encodeURIComponent(clean)}`);
      setResult(res.data?.certificate || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Certificate not found in our official registry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (urlCertId) {
      setInput(urlCertId);
      runVerify(urlCertId);
    }
  }, [urlCertId, runVerify]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = input.trim().toUpperCase();
    if (!clean) return;
    navigate(`/verify-certificate/${encodeURIComponent(clean)}`);
  };

  const issuedDate = result?.graduatedAt
    ? new Date(result.graduatedAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '—';

  return (
    <div className="min-h-screen bg-[#F0F7FF] text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-blue-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </Link>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-700">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Official Certificate Registry</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Search Card */}
        <div className="rounded-3xl border border-blue-100 bg-white p-6 shadow-[0_14px_40px_rgba(15,23,42,0.06)] sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-teal-500 text-white shadow-md">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl" style={{ color: '#0f172a' }}>
                Verify Certificate
              </h1>
              <p className="text-xs font-medium text-slate-500 sm:text-sm">
                Enter a Certificate ID or scan a certificate QR code to confirm authenticity.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="e.g. CERT-2026-GRADE1-001-A4F2"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 font-mono text-sm text-slate-900 uppercase outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 cursor-pointer transition"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              <span>Verify</span>
            </button>
          </form>
        </div>

        {/* Loading */}
        {loading && (
          <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-blue-100 bg-white p-8 text-sm font-medium text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            <span>Checking official registry…</span>
          </div>
        )}

        {/* Invalid / Not Found */}
        {!loading && error && (
          <div className="mt-6 rounded-3xl border border-red-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-red-700" style={{ color: '#b91c1c' }}>
                  Verification Failed
                </h2>
                <p className="mt-1 text-sm text-slate-600">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Verified Authentic Record */}
        {!loading && result && (
          <div className="mt-6 overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-[0_14px_40px_rgba(16,185,129,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 bg-emerald-50/70 px-6 py-4">
              <div className="flex items-center gap-2.5 text-emerald-800">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span className="text-sm font-extrabold uppercase tracking-wide">
                  Verified Authentic Certificate
                </span>
              </div>
              <span className="rounded-full bg-white px-3 py-1 font-mono text-xs font-bold text-emerald-700 border border-emerald-200">
                {result.certificateId}
              </span>
            </div>

            <div className="p-6 sm:p-8 space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Issued To
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900" style={{ color: '#0f172a' }}>
                  {result.studentName}
                </h2>
                {result.fatherName && (
                  <p className="mt-0.5 text-sm font-medium text-slate-600">
                    Son / Daughter of {result.fatherName}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <GraduationCap className="mt-0.5 h-4 w-4 text-blue-600 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400">Program / Class</p>
                    <p className="text-sm font-bold text-slate-800">
                      {result.programOrClass} {result.rollNo ? `(Roll #${result.rollNo})` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Award className="mt-0.5 h-4 w-4 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400">
                      Attendance Standing
                    </p>
                    <p className="text-sm font-bold text-emerald-700">
                      {result.attendancePercent}%
                      {result.totalDays > 0
                        ? ` (${result.presentDays} / ${result.totalDays} days)`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Building2 className="mt-0.5 h-4 w-4 text-blue-600 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400">Institute</p>
                    <p className="text-sm font-bold text-slate-800">{result.instituteName}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <UserCheck className="mt-0.5 h-4 w-4 text-teal-600 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400">
                      Authorized Signatory
                    </p>
                    <p className="text-sm font-bold text-slate-800">
                      {result.issuedByName}{' '}
                      <span className="font-normal text-slate-500">({result.authorityTitle})</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <Calendar className="mt-0.5 h-4 w-4 text-slate-500 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400">Issued On</p>
                    <p className="text-sm font-bold text-slate-800">{issuedDate}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

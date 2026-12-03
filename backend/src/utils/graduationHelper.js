import Attendance from '../models/Attendance.js';
import AttendanceRequest from '../models/AttendanceRequest.js';
import CertificateRecord from '../models/CertificateRecord.js';
import Course from '../models/Course.js';
import SystemSetting from '../models/SystemSetting.js';
import User from '../models/User.js';
import { buildCourseReport } from './attendanceReport.js';
import { getCollegeHolidaySet } from './holidayCheck.js';
import { dateInSchoolZone, minutesInSchoolZone } from './schoolDate.js';

/**
 * Resolves real institute branding & authorized signatory for graduation certificates.
 */
export const getCertificateMetadata = async (fallbackIssuerName = '') => {
  const [setting, principal] = await Promise.all([
    SystemSetting.findOne().select('instituteName authorityName authorityTitle').lean(),
    User.findOne({ role: 'principal' }).select('name').lean(),
  ]);

  const instituteName = setting?.instituteName?.trim() || 'Smart Attendance Institute';
  const issuedByName =
    setting?.authorityName?.trim() ||
    principal?.name?.trim() ||
    String(fallbackIssuerName || '').trim() ||
    'Authorized Signatory';
  const authorityTitle = setting?.authorityTitle?.trim() || 'Principal / Head of Institute';

  return { instituteName, issuedByName, authorityTitle };
};

/**
 * Generates a unique, human-readable certificate ID across batches & years.
 */
export const makeCertificateId = ({ year, code, rollNo, id, count = 1 }) => {
  const rollPart = String(rollNo || count).padStart(3, '0');
  const uniqueSuffix = String(id).slice(-4).toUpperCase();
  return `CERT-${year}-${code}-${rollPart}-${uniqueSuffix}`;
};

/**
 * Computes real attendance stats for every active student in a school class.
 * Official School formula: presentTotal = present + leave; percent = presentTotal / (presentTotal + absent).
 */
export const computeSchoolClassStats = async (className) => {
  const rows = await Attendance.aggregate([
    { $match: { className } },
    { $unwind: '$records' },
    {
      $group: {
        _id: { student: '$records.student', status: '$records.status' },
        count: { $sum: 1 },
      },
    },
  ]);

  const byStudent = new Map();
  for (const row of rows) {
    const id = String(row._id.student);
    const entry = byStudent.get(id) || { present: 0, absent: 0, leave: 0 };
    entry[row._id.status] = row.count;
    byStudent.set(id, entry);
  }

  const statsMap = new Map();
  for (const [id, c] of byStudent.entries()) {
    const presentDays = (c.present || 0) + (c.leave || 0);
    const totalDays = presentDays + (c.absent || 0);
    const percent = totalDays > 0 ? Math.round((presentDays / totalDays) * 1000) / 10 : 0;
    statsMap.set(id, { presentDays, totalDays, percent });
  }
  return statsMap;
};

/**
 * Computes real attendance stats for every active student in a college ProgramClass.
 * Official College formula: present / (present + absent) across all class courses via buildCourseReport.
 */
export const computeCollegeClassStats = async (classId, students) => {
  const today = dateInSchoolZone();
  const nowMin = minutesInSchoolZone();

  const [courses, holidays] = await Promise.all([
    Course.find({ classId }).lean(),
    getCollegeHolidaySet('2024-01-01', today),
  ]);

  const grouped = new Map();
  if (courses.length > 0 && students.length > 0) {
    const records = await AttendanceRequest.find({
      student: { $in: students.map((s) => s._id) },
      courseId: { $in: courses.map((c) => c._id) },
    })
      .select('student courseId date status')
      .lean();

    for (const r of records) {
      const key = `${r.student}:${r.courseId}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(r);
    }
  }

  const statsMap = new Map();
  for (const s of students) {
    const joinedDate = dateInSchoolZone(s.createdAt);
    let presentDays = 0;
    let absentDays = 0;

    for (const course of courses) {
      const report = buildCourseReport({
        course,
        records: grouped.get(`${s._id}:${course._id}`) || [],
        joinedDate,
        today,
        nowMin,
        holidays,
      });
      presentDays += report.present.length;
      absentDays += report.absent.length;
    }

    const totalDays = presentDays + absentDays;
    const percent = totalDays > 0 ? Math.round((presentDays / totalDays) * 1000) / 10 : 0;
    statsMap.set(String(s._id), { presentDays, totalDays, percent });
  }

  return statsMap;
};

/**
 * Formats a graduated Student or User doc into a CertificateRecord payload.
 */
export const toCertificateSnapshot = (doc, type, fallbackMeta) => {
  const isSchool = type === 'school';
  const programOrClass = isSchool
    ? doc.graduatedClass || 'School Program'
    : [doc.graduatedProgram, doc.graduatedSemester].filter(Boolean).join(' · ') || 'College Program';

  const certId = (
    doc.certificateId || `CERT-${String(doc._id).slice(-6).toUpperCase()}`
  )
    .trim()
    .toUpperCase();

  return {
    certificateId: certId,
    type,
    studentName: doc.name,
    fatherName: isSchool ? doc.fatherName || '' : '',
    rollNo: String(doc.rollNo || ''),
    programOrClass,
    attendancePercent: doc.finalAttendancePercent ?? 0,
    presentDays: doc.finalPresentDays ?? 0,
    totalDays: doc.finalTotalDays ?? 0,
    graduatedAt: doc.graduatedAt || new Date(),
    instituteName: doc.graduatedInstitute || fallbackMeta.instituteName,
    issuedByName: doc.graduatedIssuedBy || fallbackMeta.issuedByName,
    authorityTitle: doc.graduatedAuthorityTitle || fallbackMeta.authorityTitle,
  };
};

/**
 * Upserts one or more graduated student snapshots into the lightweight CertificateRecord registry.
 */
export const archiveCertificates = async (snapshots) => {
  if (!snapshots || snapshots.length === 0) return;

  await CertificateRecord.bulkWrite(
    snapshots.map((item) => ({
      updateOne: {
        filter: { certificateId: item.certificateId },
        update: { $setOnInsert: item },
        upsert: true,
      },
    })),
    { ordered: false }
  );
};

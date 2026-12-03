import mongoose from 'mongoose';
import Attendance from '../models/Attendance.js';
import AttendanceDraft from '../models/AttendanceDraft.js';
import Student from '../models/Student.js';
import User from '../models/User.js';
import { verifyActorPassword } from '../utils/clearHistoryHelper.js';
import { isRealDate } from '../validators/clearHistoryValidators.js';

export const getHistoryClasses = async (req, res) => {
  const [teachers, counts] = await Promise.all([
    User.find({ role: 'teacher', className: { $type: 'string', $ne: '' } }).select('name className'),
    Student.aggregate([{ $group: { _id: '$className', count: { $sum: 1 } } }]),
  ]);

  const countMap = new Map(counts.map((c) => [c._id, c.count]));

  const classes = teachers
    .map((t) => ({
      className: t.className,
      teacherName: t.name,
      studentCount: countMap.get(t.className) || 0,
    }))
    .sort((a, b) => a.className.localeCompare(b.className, 'en', { numeric: true }));

  res.json({ classes });
};

export const getClassStudents = async (req, res) => {
  const { className } = req.query;
  if (typeof className !== 'string' || !className.trim()) {
    return res.status(400).json({ message: 'Class name is required' });
  }
  const name = className.trim();

  const [students, countRows] = await Promise.all([
    Student.find({ className: name }).sort({ rollNo: 1 }),
    Attendance.aggregate([
      { $match: { className: name } },
      { $unwind: '$records' },
      {
        $group: {
          _id: { student: '$records.student', status: '$records.status' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const counts = new Map();
  for (const row of countRows) {
    const key = String(row._id.student);
    const entry = counts.get(key) || { present: 0, absent: 0, leave: 0 };
    entry[row._id.status] = row.count;
    counts.set(key, entry);
  }

  res.json({
    className: name,
    students: students.map((s) => ({
      id: s._id,
      name: s.name,
      fatherName: s.fatherName,
      rollNo: s.rollNo,
      className: s.className,
      counts: counts.get(String(s._id)) || { present: 0, absent: 0, leave: 0 },
    })),
  });
};

// Ek bache ki har din ki attendance (nayi se purani)
export const getStudentDays = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: 'Student not found' });

  const student = await Student.findById(id).select('className');
  if (!student) return res.status(404).json({ message: 'Student not found' });

  const studentId = new mongoose.Types.ObjectId(id);
  const days = await Attendance.aggregate([
    { $match: { className: student.className } },
    { $unwind: '$records' },
    { $match: { 'records.student': studentId } },
    { $project: { _id: 0, date: 1, status: '$records.status' } },
    { $sort: { date: -1 } },
  ]);

  res.json({ days });
};

// Kisi ek din ki poori class ki attendance
export const getClassDay = async (req, res) => {
  const { className, date } = req.query;
  if (typeof className !== 'string' || !className.trim()) {
    return res.status(400).json({ message: 'Class name is required' });
  }
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ message: 'A valid date is required' });
  }
  const name = className.trim();

  const [students, attendance] = await Promise.all([
    Student.find({ className: name }).sort({ rollNo: 1 }),
    Attendance.findOne({ className: name, date }),
  ]);

  const statusById = new Map((attendance?.records || []).map((r) => [String(r.student), r.status]));

  res.json({
    date,
    submitted: Boolean(attendance),
    students: students.map((s) => ({
      id: s._id,
      name: s.name,
      fatherName: s.fatherName,
      rollNo: s.rollNo,
      status: statusById.get(String(s._id)) || null,
    })),
  });
};

// Build an explicit Mongo filter for school history clearing; returns null on invalid scope params.
const buildSchoolClearFilter = ({ scope, className, beforeDate }) => {
  if (scope === 'all') return {};
  if (scope === 'class' && typeof className === 'string' && className.trim()) {
    return { className: className.trim() };
  }
  if (scope === 'beforeDate' && isRealDate(beforeDate)) {
    return { date: { $lte: beforeDate } };
  }
  return null;
};

export const previewClearSchoolHistory = async (req, res) => {
  const filter = buildSchoolClearFilter(req.query);
  if (!filter) {
    return res.status(400).json({ message: 'Invalid scope or filter parameters' });
  }

  const [attendanceCount, draftCount] = await Promise.all([
    Attendance.countDocuments(filter),
    AttendanceDraft.countDocuments(filter),
  ]);

  res.json({ attendanceCount, draftCount, totalCount: attendanceCount + draftCount });
};

export const clearSchoolHistory = async (req, res) => {
  const { scope, className, beforeDate, password } = req.body;

  const auth = await verifyActorPassword(req.user._id, password);
  if (!auth.ok) return res.status(auth.status).json({ message: auth.message });

  const filter = buildSchoolClearFilter({ scope, className, beforeDate });
  if (!filter) {
    return res.status(400).json({ message: 'Invalid clear-history filter' });
  }

  const [attResult, draftResult] = await Promise.all([
    Attendance.deleteMany(filter),
    AttendanceDraft.deleteMany(filter),
  ]);

  res.json({
    success: true,
    deletedAttendanceCount: attResult.deletedCount || 0,
    deletedDraftCount: draftResult.deletedCount || 0,
    message: `Cleared ${attResult.deletedCount || 0} attendance day(s) and ${draftResult.deletedCount || 0} draft(s).`,
  });
};
import mongoose from 'mongoose';
import AttendanceRequest from '../models/AttendanceRequest.js';
import Course from '../models/Course.js';
import ProgramClass, { classLabel } from '../models/ProgramClass.js';
import User from '../models/User.js';
import { verifyActorPassword } from '../utils/clearHistoryHelper.js';
import { addMonthsToDate, coursePeriod, nextDay } from '../utils/courseTime.js';
import { parseHistoryQuery } from '../utils/historyFilter.js';
import { dateInSchoolZone } from '../utils/schoolDate.js';
import { isRealDate } from '../validators/clearHistoryValidators.js';

const PAGE_SIZE = 20;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const publicHistoryRow = (r) => ({
  id: String(r._id),
  studentName: r.student?.name || 'Deleted student',
  rollNo: r.student?.rollNo || '',
  className: r.className,
  courseName: r.courseName || '',
  date: r.date,
  time: r.createdAt,
  status: r.status,
  // A decided request without an admin was decided by the server itself
  decidedBy: r.status === 'pending' ? '' : r.decidedBy?.name || 'Auto',
  verdict: r.locationCheck?.verdict || '',
  distance: r.locationCheck?.distance ?? null,
  markedByAdmin: Boolean(r.markedByAdmin),
  adminNote: r.adminNote || '',
});

const emptyPage = (page) => ({ total: 0, page, pages: 1, requests: [] });

export const getAttendanceHistory = async (req, res) => {
  const parsed = parseHistoryQuery(req.query);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  const { from, to, classId, courseId, status, q, page } = parsed.value;
  const filter = {};

  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = to;
  }
  if (status) filter.status = status;
  if (courseId) filter.courseId = courseId;

  if (classId) {
    const cls = await ProgramClass.findById(classId);
    if (!cls) return res.json(emptyPage(page));
    filter.className = classLabel(cls);
  }

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    const students = await User.find({
      role: 'student',
      $or: [{ name: pattern }, { rollNo: pattern }],
    })
      .select('_id')
      .limit(200);
    if (students.length === 0) return res.json(emptyPage(page));
    filter.student = { $in: students.map((s) => s._id) };
  }

  const [total, rows] = await Promise.all([
    AttendanceRequest.countDocuments(filter),
    AttendanceRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate('student', 'name rollNo')
      .populate('decidedBy', 'name')
      .lean(),
  ]);

  res.json({
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    requests: rows.map(publicHistoryRow),
  });
};

// Build an explicit Mongo filter + course query for college/online history clearing.
const resolveAdminClearTarget = async ({ scope, classId, beforeDate }) => {
  if (scope === 'all') {
    return { requestFilter: {}, courseFilter: {} };
  }
  if (scope === 'class') {
    if (!mongoose.isValidObjectId(classId)) return { error: 'Please select a valid class' };
    const cls = await ProgramClass.findById(classId).lean();
    if (!cls) return { error: 'Selected class not found', status: 404 };

    const courses = await Course.find({ classId: cls._id }).select('_id').lean();
    const courseIds = courses.map((c) => c._id);
    const label = classLabel(cls);

    const requestFilter =
      courseIds.length > 0
        ? { $or: [{ className: label }, { courseId: { $in: courseIds } }] }
        : { className: label };

    return { requestFilter, courseFilter: { classId: cls._id } };
  }
  if (scope === 'beforeDate' && isRealDate(beforeDate)) {
    return { requestFilter: { date: { $lte: beforeDate } }, courseFilter: {} };
  }
  return { error: 'Invalid scope or filter parameters' };
};

// Advance active course startDate so cleared days are not retroactively counted as Absent.
const advanceClearedCourseDates = async ({ scope, beforeDate, courseFilter }) => {
  const today = dateInSchoolZone();
  const cutoffNext = scope === 'beforeDate' ? nextDay(beforeDate) : today;
  const courses = await Course.find(courseFilter);

  let updated = 0;
  for (const c of courses) {
    const { startDate, endDate } = coursePeriod(c);
    if (startDate >= cutoffNext) continue;

    c.startDate = cutoffNext;
    if (scope !== 'beforeDate' && endDate >= today) {
      c.endDate = addMonthsToDate(today, 6);
    } else if (!c.endDate) {
      c.endDate = endDate;
    }
    await c.save();
    updated++;
  }
  return updated;
};

export const previewClearAdminHistory = async (req, res) => {
  const target = await resolveAdminClearTarget(req.query);
  if (target.error) {
    return res.status(target.status || 400).json({ message: target.error });
  }

  const requestCount = await AttendanceRequest.countDocuments(target.requestFilter);
  res.json({ requestCount, totalCount: requestCount });
};

export const clearAdminHistory = async (req, res) => {
  const { scope, classId, beforeDate, resetCourseDates = true, password } = req.body;

  const auth = await verifyActorPassword(req.user._id, password);
  if (!auth.ok) return res.status(auth.status).json({ message: auth.message });

  const target = await resolveAdminClearTarget({ scope, classId, beforeDate });
  if (target.error) {
    return res.status(target.status || 400).json({ message: target.error });
  }

  const deleted = await AttendanceRequest.deleteMany(target.requestFilter);
  const resetCourses = resetCourseDates
    ? await advanceClearedCourseDates({ scope, beforeDate, courseFilter: target.courseFilter })
    : 0;

  res.json({
    success: true,
    deletedRequestCount: deleted.deletedCount || 0,
    resetCourseCount: resetCourses,
    message: `Cleared ${deleted.deletedCount || 0} attendance record(s)${
      resetCourses > 0 ? ` and reset ${resetCourses} course start date(s)` : ''
    }.`,
  });
};
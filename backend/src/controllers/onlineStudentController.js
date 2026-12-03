import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import AttendanceRequest from '../models/AttendanceRequest.js';
import FaceDescriptor from '../models/FaceDescriptor.js';
import ProgramClass, { classLabel } from '../models/ProgramClass.js';
import PushSubscription from '../models/PushSubscription.js';
import User from '../models/User.js';
import { buildStudentAttendance } from '../utils/studentReport.js';
import {
  computeCollegeClassStats,
  getCertificateMetadata,
  makeCertificateId,
} from '../utils/graduationHelper.js';

const EMAIL_TAKEN = 'This email is already registered';
const ROLL_TAKEN = 'This roll number is already taken in this class';
const BAD_CLASS = 'The selected class does not exist';

const toPublic = (u, cls) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  rollNo: u.rollNo,
  classId: cls ? String(cls._id) : '',
  className: u.className,
  program: cls?.program || '',
  semester: cls?.semester || '',
  role: u.role,
  createdAt: u.createdAt,
});

const duplicateMessage = (err) => (err.keyPattern?.rollNo ? ROLL_TAKEN : EMAIL_TAKEN);

export const getOnlineStudents = async (req, res) => {
  const filter = { role: 'student', enrollmentStatus: { $ne: 'graduated' } };
  const { classId } = req.query;

  if (typeof classId === 'string' && classId) {
    if (!mongoose.isValidObjectId(classId)) return res.json({ students: [] });
    filter.classId = classId;
  }

  const students = await User.find(filter)
    .sort({ createdAt: -1 })
    .populate('classId', 'program semester');

  res.json({
    students: students.map((s) => toPublic(s, s.classId?.program ? s.classId : null)),
  });
};

export const createOnlineStudent = async (req, res) => {
  const { name, rollNo, classId, email, password } = req.body;

  const cls = await ProgramClass.findById(classId);
  if (!cls) return res.status(400).json({ message: BAD_CLASS });

  const emailTaken = await User.findOne({ email });
  if (emailTaken) return res.status(409).json({ message: EMAIL_TAKEN });

  const rollTaken = await User.findOne({ role: 'student', classId: cls._id, rollNo });
  if (rollTaken) return res.status(409).json({ message: ROLL_TAKEN });

  const hashed = await bcrypt.hash(password, 12);
  try {
    const student = await User.create({
      name,
      email,
      password: hashed,
      role: 'student',
      classId: cls._id,
      className: classLabel(cls),
      rollNo,
    });
    res.status(201).json({ student: toPublic(student, cls) });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: duplicateMessage(err) });
    throw err;
  }
};

export const updateOnlineStudent = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: 'Student not found' });

  const student = await User.findOne({ _id: id, role: 'student' }).select('+password');
  if (!student) return res.status(404).json({ message: 'Student not found' });

  const { name, rollNo, classId, email, password } = req.body;

  let cls = student.classId ? await ProgramClass.findById(student.classId) : null;
  if (classId !== undefined && (!cls || String(cls._id) !== classId)) {
    const next = await ProgramClass.findById(classId);
    if (!next) return res.status(400).json({ message: BAD_CLASS });
    cls = next;
  }
  if (!cls) return res.status(400).json({ message: BAD_CLASS });

  if (email !== undefined && email !== student.email) {
    const taken = await User.findOne({ email });
    if (taken) return res.status(409).json({ message: EMAIL_TAKEN });
    student.email = email;
  }

  const finalRoll = rollNo !== undefined ? rollNo : student.rollNo;
  const clash = await User.findOne({
    role: 'student',
    classId: cls._id,
    rollNo: finalRoll,
    _id: { $ne: student._id },
  });
  if (clash) return res.status(409).json({ message: ROLL_TAKEN });

  student.classId = cls._id;
  student.className = classLabel(cls);
  student.rollNo = finalRoll;
  if (name !== undefined) student.name = name;
  if (password) student.password = await bcrypt.hash(password, 12);

  try {
    await student.save();
    res.json({ student: toPublic(student, cls) });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: duplicateMessage(err) });
    throw err;
  }
};

export const deleteOnlineStudent = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: 'Student not found' });

  const student = await User.findOneAndDelete({ _id: id, role: 'student' });
  if (!student) return res.status(404).json({ message: 'Student not found' });

  await AttendanceRequest.deleteMany({ student: student._id }).catch((err) =>
    console.error('Request cleanup failed:', err.message)
  );

  res.json({ message: 'Student deleted successfully' });
};

/* ---------- Phone change requests ---------- */

export const getDeviceChanges = async (req, res) => {
  const students = await User.find({
    role: 'student',
    pendingDeviceId: { $type: 'string', $ne: '' },
  })
    .sort({ pendingDeviceAt: -1 })
    .select('name rollNo className pendingDeviceAt');

  res.json({
    changes: students.map((s) => ({
      id: String(s._id),
      studentName: s.name,
      rollNo: s.rollNo || '',
      className: s.className || '',
      time: s.pendingDeviceAt,
    })),
  });
};

export const decideDeviceChange = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: 'Request not found' });

  const student = await User.findOne({ _id: id, role: 'student' }).select('pendingDeviceId');
  if (!student) return res.status(404).json({ message: 'Request not found' });

  const pending = student.pendingDeviceId;
  if (!pending) return res.status(409).json({ message: 'This request has already been decided' });

  const accept = req.body.decision === 'accept';

  // The new phone must not belong to another student
  if (accept && (await User.exists({ _id: { $ne: student._id }, role: 'student', deviceId: pending }))) {
    return res.status(409).json({ message: 'This phone is already used by another student' });
  }

  const result = await User.updateOne(
    { _id: student._id, pendingDeviceId: pending },
    {
      ...(accept ? { $set: { deviceId: pending, deviceBoundAt: new Date() } } : {}),
      $unset: { pendingDeviceId: '', pendingDeviceAt: '' },
    }
  );
  if (result.modifiedCount === 0) {
    return res.status(409).json({ message: 'This request has already been decided' });
  }

  res.json({ message: accept ? 'Phone change accepted' : 'Phone change rejected' });
};

/* ---------- Attendance of one student ---------- */

// Present, pending and absent dates of the student for every course
export const getStudentAttendance = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: 'Student not found' });

  const student = await User.findOne({ _id: id, role: 'student' }).select(
    'name rollNo classId createdAt'
  );
  if (!student) return res.status(404).json({ message: 'Student not found' });

  res.json({
    student: { id: String(student._id), name: student.name, rollNo: student.rollNo || '' },
    courses: await buildStudentAttendance(student),
  });
};

/* ---------- Bulk Create Online Students ---------- */

export const bulkCreateOnlineStudents = async (req, res) => {
  const { classId, students } = req.body;

  const cls = await ProgramClass.findById(classId);
  if (!cls) return res.status(400).json({ message: BAD_CLASS });

  const emailsToTest = students.map((s) => s.email.toLowerCase().trim());
  const existingInClass = await User.find({ role: 'student', classId: cls._id }).select('rollNo email');
  const existingRolls = new Set(existingInClass.map((s) => String(s.rollNo).trim()));
  const allExistingEmails = new Set(
    (await User.find({ email: { $in: emailsToTest } }).select('email')).map((u) => u.email.toLowerCase().trim())
  );

  const defaultHashed = await bcrypt.hash('Student@123', 10);
  const toInsert = [];
  const errors = [];
  const seenRolls = new Set();
  const seenEmails = new Set();

  for (const s of students) {
    const rollStr = String(s.rollNo).trim();
    const emailLower = s.email.toLowerCase().trim();

    if (seenRolls.has(rollStr) || existingRolls.has(rollStr)) {
      errors.push({ rollNo: s.rollNo, name: s.name, reason: 'Duplicate roll number in this class' });
      continue;
    }
    if (seenEmails.has(emailLower) || allExistingEmails.has(emailLower)) {
      errors.push({ rollNo: s.rollNo, name: s.name, reason: 'Email already registered' });
      continue;
    }

    seenRolls.add(rollStr);
    seenEmails.add(emailLower);

    let hashedPassword = defaultHashed;
    if (s.password && s.password.trim() && s.password.trim() !== 'Student@123') {
      hashedPassword = await bcrypt.hash(s.password.trim(), 10);
    }

    toInsert.push({
      name: s.name.trim(),
      email: emailLower,
      password: hashedPassword,
      role: 'student',
      classId: cls._id,
      className: classLabel(cls),
      rollNo: rollStr,
    });
  }

  let createdCount = 0;
  if (toInsert.length > 0) {
    const created = await User.insertMany(toInsert, { ordered: false });
    createdCount = created.length;
  }

  res.status(201).json({
    success: true,
    createdCount,
    skippedCount: errors.length,
    errors,
  });
};

/* ---------- Graduate / Pass Out Online Class ---------- */

export const graduateClass = async (req, res) => {
  const { classId } = req.body;
  if (!mongoose.isValidObjectId(classId)) return res.status(400).json({ message: 'Invalid class ID' });

  const cls = await ProgramClass.findById(classId);
  if (!cls) return res.status(404).json({ message: 'Class not found' });

  const students = await User.find({
    role: 'student',
    classId: cls._id,
    enrollmentStatus: { $ne: 'graduated' },
  });

  if (students.length === 0) {
    return res.status(400).json({ message: 'No active students in this class to pass out' });
  }

  const [meta, statsMap] = await Promise.all([
    getCertificateMetadata(req.user?.name),
    computeCollegeClassStats(cls._id, students),
  ]);

  const now = new Date();
  const year = now.getFullYear();
  const progCode = cls.program.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'PROG';

  let count = 0;
  for (const s of students) {
    const stat = statsMap.get(String(s._id)) || { presentDays: 0, totalDays: 0, percent: 0 };

    s.enrollmentStatus = 'graduated';
    s.graduatedAt = now;
    s.graduatedProgram = cls.program;
    s.graduatedSemester = cls.semester;
    s.finalAttendancePercent = stat.percent;
    s.finalPresentDays = stat.presentDays;
    s.finalTotalDays = stat.totalDays;
    s.graduatedInstitute = meta.instituteName;
    s.graduatedIssuedBy = meta.issuedByName;
    s.graduatedAuthorityTitle = meta.authorityTitle;
    s.certificateId = makeCertificateId({
      year,
      code: progCode,
      rollNo: s.rollNo,
      id: s._id,
      count: count + 1,
    });
    s.classId = null;
    s.className = '';
    await s.save();
    count++;
  }

  res.json({
    success: true,
    message: `Successfully passed out ${count} students from ${cls.program} (${cls.semester})`,
    graduatedCount: count,
  });
};

export const getGraduatedStudents = async (req, res) => {
  const [students, fallbackMeta] = await Promise.all([
    User.find({ role: 'student', enrollmentStatus: 'graduated' })
      .sort({ graduatedAt: -1, name: 1 })
      .lean(),
    getCertificateMetadata(req.user?.name),
  ]);

  res.json({
    students: students.map((s) => ({
      id: String(s._id),
      name: s.name,
      rollNo: s.rollNo || '—',
      program: s.graduatedProgram || '—',
      semester: s.graduatedSemester || '—',
      graduatedAt: s.graduatedAt,
      attendancePercent: s.finalAttendancePercent ?? 0,
      presentDays: s.finalPresentDays ?? 0,
      totalDays: s.finalTotalDays ?? 0,
      instituteName: s.graduatedInstitute || fallbackMeta.instituteName,
      issuedByName: s.graduatedIssuedBy || fallbackMeta.issuedByName,
      authorityTitle: s.graduatedAuthorityTitle || fallbackMeta.authorityTitle,
      certificateId: s.certificateId || `CERT-${s._id.toString().slice(-6).toUpperCase()}`,
    })),
  });
};

// Shared cleanup when removing graduated online student accounts
const cleanupOnlineStudentArtifacts = (userIds) =>
  Promise.all([
    AttendanceRequest.deleteMany({ student: { $in: userIds } }),
    FaceDescriptor.deleteMany({ userId: { $in: userIds } }),
    PushSubscription.deleteMany({ userId: { $in: userIds } }),
  ]).catch((err) => console.error('Graduated cleanup failed:', err.message));

export const deleteGraduatedStudent = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).json({ message: 'Graduated student not found' });
  }

  const deleted = await User.findOneAndDelete({
    _id: id,
    role: 'student',
    enrollmentStatus: 'graduated',
  });
  if (!deleted) {
    return res.status(404).json({ message: 'Graduated student not found' });
  }

  await cleanupOnlineStudentArtifacts([deleted._id]);

  res.json({
    success: true,
    deletedCount: 1,
    message: `${deleted.name} removed from graduated records`,
  });
};

export const bulkDeleteGraduatedStudents = async (req, res) => {
  const { studentIds } = req.body;
  const targets = await User.find({
    _id: { $in: studentIds },
    role: 'student',
    enrollmentStatus: 'graduated',
  })
    .select('_id')
    .lean();

  if (targets.length === 0) {
    return res.status(404).json({ message: 'No matching graduated students found' });
  }

  const ids = targets.map((t) => t._id);
  const result = await User.deleteMany({ _id: { $in: ids } });
  await cleanupOnlineStudentArtifacts(ids);

  res.json({
    success: true,
    deletedCount: result.deletedCount || ids.length,
    message: `Removed ${result.deletedCount || ids.length} graduated student(s)`,
  });
};


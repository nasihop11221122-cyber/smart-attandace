import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    // Abhi register hone wala har user super_admin hai (aapki requirement). Baad me isay change kar lena.
    role: { type: String, enum: ['super_admin', 'admin', 'principal', 'teacher', 'student', 'user'], default: 'super_admin' },
    className: { type: String, trim: true, maxlength: 100 },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProgramClass' },
    rollNo: { type: String, trim: true, maxlength: 30 },
    // Online system: student ka registered phone (browser ki random id)
    deviceId: { type: String, trim: true, maxlength: 64 },
    deviceBoundAt: { type: Date },
    // Naye phone ki request jo admin ki manzoori ka intezar kar rahi hai
    pendingDeviceId: { type: String, trim: true, maxlength: 64 },
    pendingDeviceAt: { type: Date },
    language: { type: String, enum: ['en', 'ar', 'ur'], default: 'en' },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    failedAttemptWindowStart: { type: Date, default: null, select: false },
    lockoutStage: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    enrollmentStatus: { type: String, enum: ['active', 'graduated'], default: 'active' },
    graduatedAt: { type: Date },
    graduatedProgram: { type: String },
    graduatedSemester: { type: String },
    certificateId: { type: String },
    finalAttendancePercent: { type: Number, default: 0 },
    finalPresentDays: { type: Number, default: 0 },
    finalTotalDays: { type: Number, default: 0 },
    graduatedInstitute: { type: String, trim: true },
    graduatedIssuedBy: { type: String, trim: true },
    graduatedAuthorityTitle: { type: String, trim: true },
  },
  { timestamps: true }
);

// Database level par sirf ek super_admin allow karta hai (race condition bhi rok deta hai)
userSchema.index(
  { role: 1 },
  { unique: true, partialFilterExpression: { role: 'super_admin' } }
);
userSchema.index({ certificateId: 1 }, { sparse: true });

// Database level par ek class ka sirf ek teacher (form master) allow karta hai
userSchema.index(
  { className: 1 },
  { unique: true, partialFilterExpression: { role: 'teacher', className: { $type: 'string' } } }
);

// Online system: ek class me ek roll number sirf ek student ka ho sakta hai
userSchema.index(
  { className: 1, rollNo: 1 },
  { unique: true, partialFilterExpression: { role: 'student', rollNo: { $type: 'string' } } }
);

export default mongoose.model('User', userSchema);
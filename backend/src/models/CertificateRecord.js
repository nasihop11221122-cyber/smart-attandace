import mongoose from 'mongoose';

/**
 * Lightweight (~350B) permanent certificate registry.
 * Preserves QR/ID verification even after graduated Student/User accounts
 * and heavy attendance/face records are deleted to keep storage light.
 */
const certificateRecordSchema = new mongoose.Schema(
  {
    certificateId: { type: String, required: true, unique: true, trim: true, uppercase: true },
    type: { type: String, enum: ['school', 'college'], required: true },
    studentName: { type: String, required: true, trim: true },
    fatherName: { type: String, default: '', trim: true },
    rollNo: { type: String, default: '', trim: true },
    programOrClass: { type: String, required: true, trim: true },
    attendancePercent: { type: Number, default: 0 },
    presentDays: { type: Number, default: 0 },
    totalDays: { type: Number, default: 0 },
    graduatedAt: { type: Date, default: Date.now },
    instituteName: { type: String, required: true, trim: true },
    issuedByName: { type: String, required: true, trim: true },
    authorityTitle: { type: String, default: 'Principal / Head of Institute', trim: true },
  },
  { timestamps: true }
);

export default mongoose.model('CertificateRecord', certificateRecordSchema);

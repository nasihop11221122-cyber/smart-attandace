import * as jspdfPkg from 'jspdf';
import QRCode from 'qrcode';

const jsPDF = jspdfPkg.jsPDF || jspdfPkg.default?.jsPDF || jspdfPkg.default || jspdfPkg;

const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Generates an official, verifiable, high-resolution Landscape Certificate PDF
 * with real attendance metrics, real signatory metadata, and an embedded verification QR code.
 */
export async function generateStudentCertificate(student, defaultInstituteName = 'Smart Attendance Institute') {
  if (!student) {
    throw new Error('Student data is missing');
  }

  const studentName = String(student.name || 'Valued Student').trim();
  const fatherName = student.fatherName ? String(student.fatherName).trim() : '';
  const rollText = student.rollNo ? `(Roll No: #${student.rollNo})` : '';
  const classParts = [student.program || student.className, student.semester].filter(Boolean);
  const className = classParts.join(' · ') || 'Academic Program';

  const instituteName = String(student.instituteName || defaultInstituteName || 'Smart Attendance Institute').trim();
  const issuedByName = String(student.issuedByName || '').trim();
  const authorityTitle = String(student.authorityTitle || 'Principal / Head of Institute').trim();

  const pct = student.attendancePercent ?? 0;
  const presentDays = Number(student.presentDays || 0);
  const totalDays = Number(student.totalDays || 0);
  const certId = student.certificateId || `CERT-${String(student.id || Date.now()).slice(-6).toUpperCase()}`;

  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  const verifyUrl = `${origin}/verify-certificate/${encodeURIComponent(certId)}`;

  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#0f172a', light: '#fefefa' },
    });
  } catch (err) {
    console.warn('QR generation skipped:', err);
  }

  // A4 Landscape: 297mm x 210mm
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  // 1. Background Ivory Parchment
  doc.setFillColor(254, 254, 250);
  doc.rect(0, 0, width, height, 'F');

  // 2. Multi-Layer Ornate Borders
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(3);
  doc.rect(10, 10, width - 20, height - 20);

  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(1.2);
  doc.rect(14, 14, width - 28, height - 28);

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.3);
  doc.rect(16, 16, width - 32, height - 32);

  // 3. Corner Ornaments
  const drawCorner = (x, y, xDir, yDir) => {
    doc.setDrawColor(217, 119, 6);
    doc.setLineWidth(2);
    doc.line(x, y, x + xDir * 12, y);
    doc.line(x, y, x, y + yDir * 12);
    doc.setFillColor(15, 23, 42);
    doc.circle(x + xDir * 4, y + yDir * 4, 1.2, 'FD');
  };
  drawCorner(18, 18, 1, 1);
  drawCorner(width - 18, 18, -1, 1);
  drawCorner(18, height - 18, 1, -1);
  drawCorner(width - 18, height - 18, -1, -1);

  // 4. Institute Header
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(217, 119, 6);
  doc.setFontSize(11);
  doc.text(instituteName.toUpperCase(), width / 2, 28, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(26);
  doc.text('CERTIFICATE OF MERIT & COMPLETION', width / 2, 41, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(9.5);
  doc.text('OFFICIAL VERIFIED RECORD OF ACADEMIC ATTENDANCE & CONDUCT', width / 2, 48, { align: 'center' });

  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.6);
  doc.line(width / 2 - 60, 53, width / 2 + 60, 53);
  doc.setFillColor(217, 119, 6);
  doc.circle(width / 2, 53, 1.5, 'F');

  // 5. Recipient
  doc.setFont('times', 'italic');
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(13);
  doc.text('This is proudly presented to', width / 2, 64, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.setFontSize(27);
  doc.text(studentName, width / 2, 76, { align: 'center' });

  const nameWidth = doc.getTextWidth(studentName);
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.8);
  doc.line(width / 2 - (nameWidth / 2 + 8), 79, width / 2 + (nameWidth / 2 + 8), 79);

  if (fatherName) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(10.5);
    doc.text(`Son / Daughter of ${fatherName}`, width / 2, 86, { align: 'center' });
  }

  // 6. Program / Class Citation
  const descTop = fatherName ? 94 : 90;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(11);
  doc.text('for successfully completing academic tenure and passing out in', width / 2, descTop, {
    align: 'center',
  });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text(`${className} ${rollText}`.trim(), width / 2, descTop + 8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(10);
  doc.text(
    'Verified against official institutional attendance logs maintained in the Smart Attendance Registry.',
    width / 2,
    descTop + 16,
    { align: 'center' }
  );

  // 7. Verified Attendance Standing Pill
  const badgeY = 123;
  const badgeText =
    totalDays > 0
      ? `VERIFIED ATTENDANCE: ${pct}%  (${presentDays} / ${totalDays} Days Attended)`
      : `VERIFIED ATTENDANCE STANDING: ${pct}%`;
  const badgeW = totalDays > 0 ? 132 : 104;

  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(13, 148, 136);
  doc.setLineWidth(0.8);
  doc.roundedRect(width / 2 - badgeW / 2, badgeY, badgeW, 15, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.setFontSize(10.5);
  doc.text(badgeText, width / 2, badgeY + 9.8, { align: 'center' });

  // 8. Footer: QR Verification + Registry Meta + Seal + Real Authority Signature
  const footerY = 165;

  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', 26, footerY - 12, 24, 24);
  }

  const metaX = qrDataUrl ? 54 : 28;
  const issueDate = student.graduatedAt
    ? new Date(student.graduatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.text(`Certificate ID: ${certId}`, metaX, footerY - 5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8.5);
  doc.text(`Issued On: ${issueDate}`, metaX, footerY + 1);
  doc.text('Scan QR or verify online at /verify-certificate', metaX, footerY + 7);

  // Center Seal
  const sealX = width / 2 + 12;
  const sealY = footerY + 1;
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(1);
  doc.circle(sealX, sealY, 12.5, 'FD');
  doc.setFillColor(217, 119, 6);
  doc.circle(sealX, sealY, 9.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.text('VERIFIED', sealX, sealY - 1.5, { align: 'center' });
  doc.text('REGISTRY', sealX, sealY + 2.5, { align: 'center' });
  doc.text('AUTHENTIC', sealX, sealY + 6, { align: 'center' });

  // Right Side: Real Signatory
  const sigX = width - 78;
  doc.setDrawColor(71, 85, 105);
  doc.setLineWidth(0.6);
  doc.line(sigX, footerY + 2, sigX + 52, footerY + 2);

  if (issuedByName) {
    doc.setFont('times', 'italic');
    doc.setTextColor(15, 118, 110);
    doc.setFontSize(13.5);
    doc.text(issuedByName, sigX + 26, footerY - 1, { align: 'center' });
  }

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.text('AUTHORIZED SIGNATURE', sigX + 26, footerY + 7, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text(authorityTitle, sigX + 26, footerY + 12, { align: 'center' });

  const safeName = studentName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeName}_${certId}.pdf`;

  try {
    doc.save(filename);
  } catch (err) {
    console.warn('doc.save failed, trying blob fallback:', err);
    const blob = doc.output('blob');
    saveBlob(blob, filename);
  }
}

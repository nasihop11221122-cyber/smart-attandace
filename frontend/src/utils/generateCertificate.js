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
 * Renders the crimson-and-gold Official Certificate background artwork (waves,
 * double metallic gold borders, and scalloped laurel medal) onto an offscreen canvas.
 */
function renderCertificateArtworkCanvas() {
  const W = 1754; // A4 landscape @ 150 DPI
  const H = 1240;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Helper: Metallic gold gradient
  const goldGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#9A6B16');
    g.addColorStop(0.28, '#E6C25A');
    g.addColorStop(0.52, '#FFF1A8');
    g.addColorStop(0.76, '#C89B2B');
    g.addColorStop(1, '#8C5E11');
    return g;
  };

  // Helper: Deep crimson gradient
  const crimsonGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#780A0F');
    g.addColorStop(0.5, '#A91219');
    g.addColorStop(1, '#68080D');
    return g;
  };

  // 1. Crisp white base
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // 2. Subtle light-silver sweeping background waves
  ctx.save();
  const wave1 = ctx.createLinearGradient(0, 0, W * 0.65, H);
  wave1.addColorStop(0, 'rgba(226, 232, 240, 0.42)');
  wave1.addColorStop(1, 'rgba(241, 245, 249, 0.12)');
  ctx.fillStyle = wave1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.32, 0);
  ctx.bezierCurveTo(W * 0.24, H * 0.42, W * 0.42, H * 0.72, W * 0.68, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  const wave2 = ctx.createLinearGradient(W * 0.7, 0, W, H);
  wave2.addColorStop(0, 'rgba(241, 245, 249, 0.25)');
  wave2.addColorStop(1, 'rgba(203, 213, 225, 0.5)');
  ctx.fillStyle = wave2;
  ctx.beginPath();
  ctx.moveTo(W * 0.75, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H * 0.85);
  ctx.bezierCurveTo(W * 0.78, H * 0.65, W * 0.68, H * 0.35, W * 0.75, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. Top-left metallic gold ribbon + crimson corner accent
  ctx.save();
  ctx.fillStyle = goldGrad(0, 0, W * 0.18, H * 0.36);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.145, 0);
  ctx.bezierCurveTo(W * 0.08, H * 0.12, W * 0.03, H * 0.24, 0, H * 0.36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = crimsonGrad(0, 0, W * 0.1, H * 0.16);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.105, 0);
  ctx.bezierCurveTo(W * 0.06, H * 0.07, W * 0.025, H * 0.12, 0, H * 0.165);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 4. Right-side crimson swoop + bottom-right gold ribbon + bottom sweeping crimson wave
  ctx.save();
  // Dark crimson right-side curve
  ctx.fillStyle = crimsonGrad(W * 0.72, H * 0.25, W, H);
  ctx.beginPath();
  ctx.moveTo(W, H * 0.26);
  ctx.bezierCurveTo(W * 0.94, H * 0.58, W * 0.82, H * 0.78, W * 0.6, H);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Metallic gold right-bottom swoosh
  ctx.fillStyle = goldGrad(W * 0.6, H * 0.92, W, H * 0.56);
  ctx.beginPath();
  ctx.moveTo(W, H * 0.56);
  ctx.bezierCurveTo(W * 0.89, H * 0.74, W * 0.76, H * 0.86, W * 0.58, H * 0.94);
  ctx.lineTo(W * 0.65, H);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Main sweeping bottom crimson wave (left to right)
  ctx.fillStyle = crimsonGrad(0, H * 0.65, W, H);
  ctx.beginPath();
  ctx.moveTo(0, H * 0.67);
  ctx.bezierCurveTo(W * 0.28, H * 0.88, W * 0.64, H * 0.96, W, H * 0.75);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Double thin rectangular metallic gold border framing the entire certificate
  const b1 = 48;
  const b2 = 62;
  ctx.strokeStyle = goldGrad(0, 0, W, H);
  ctx.lineWidth = 6;
  ctx.strokeRect(b1, b1, W - b1 * 2, H - b1 * 2);
  ctx.lineWidth = 3.2;
  ctx.strokeRect(b2, b2, W - b2 * 2, H - b2 * 2);

  // 6. Left-side Gold Rosette Medal ("AWARD OF EXCELLENCE" + Stars + Laurel + Ribbons)
  const mx = 330;
  const my = 435;
  ctx.save();

  // Helper: 5-pointed golden star
  const drawStar = (cx, cy, outerR, innerR) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const sx = cx + Math.cos(a) * r;
      const sy = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = goldGrad(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
    ctx.fill();
  };

  // Hanging notched crimson ribbon tails with inner gold trim lines
  const drawTail = (angleRad, offsetX) => {
    ctx.save();
    ctx.translate(mx + offsetX, my + 74);
    ctx.rotate(angleRad);
    ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;

    const rGrad = ctx.createLinearGradient(-32, 0, 32, 130);
    rGrad.addColorStop(0, '#7F1D1D');
    rGrad.addColorStop(0.35, '#DC2626');
    rGrad.addColorStop(0.65, '#B91C1C');
    rGrad.addColorStop(1, '#580509');
    ctx.fillStyle = rGrad;

    ctx.beginPath();
    ctx.moveTo(-27, 0);
    ctx.lineTo(27, 0);
    ctx.lineTo(31, 132);
    ctx.lineTo(0, 104);
    ctx.lineTo(-31, 132);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#E6C25A';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Inner parallel gold trim stripes along both edges
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-21, 6);
    ctx.lineTo(-24, 121);
    ctx.moveTo(21, 6);
    ctx.lineTo(24, 121);
    ctx.stroke();
    ctx.restore();
  };
  drawTail(0.28, -24);
  drawTail(-0.28, 24);

  // Outer drop shadow under rosette seal
  ctx.shadowColor = 'rgba(15, 23, 42, 0.3)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 8;

  // Scalloped 28-point golden sunburst rosette
  const teeth = 28;
  const outerR = 104;
  const innerR = 93;
  ctx.fillStyle = goldGrad(mx - outerR, my - outerR, mx + outerR, my + outerR);
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / teeth;
    const px = mx + Math.cos(a) * r;
    const py = my + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Raised golden bevel rings
  ctx.save();
  ctx.beginPath();
  ctx.arc(mx, my, 85, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad(mx - 85, my - 85, mx + 85, my + 85);
  ctx.fill();
  ctx.strokeStyle = '#7C510B';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(mx, my, 76, 0, Math.PI * 2);
  ctx.strokeStyle = '#FFF7CC';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Deep crimson radial center
  const centerGrad = ctx.createRadialGradient(mx, my - 10, 8, mx, my, 71);
  centerGrad.addColorStop(0, '#C81E1E');
  centerGrad.addColorStop(0.55, '#991B1B');
  centerGrad.addColorStop(1, '#580509');
  ctx.beginPath();
  ctx.arc(mx, my, 71, 0, Math.PI * 2);
  ctx.fillStyle = centerGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(mx, my, 67, 0, Math.PI * 2);
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Curved golden laurel wreaths along left & right inner arcs
  const drawLaurelSide = (side) => {
    ctx.save();
    ctx.strokeStyle = '#F5D061';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(
      mx,
      my,
      53,
      side < 0 ? Math.PI * 0.66 : -Math.PI * 0.34,
      side < 0 ? Math.PI * 1.34 : Math.PI * 0.34
    );
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const angle = Math.PI * 0.68 + t * (Math.PI * 0.64);
      const lx = mx + side * Math.sin(angle) * 53;
      const ly = my + Math.cos(angle) * 53;

      // Outer leaf
      ctx.save();
      ctx.translate(lx + side * 3, ly);
      ctx.rotate(side * (angle - 0.55));
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inner leaf
      ctx.save();
      ctx.translate(lx - side * 3.5, ly + 1);
      ctx.rotate(side * (angle - 0.15));
      ctx.fillStyle = '#F5D061';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 7.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };
  drawLaurelSide(-1);
  drawLaurelSide(1);

  // Top golden 5-pointed star
  drawStar(mx, my - 36, 15.5, 6.4);

  // "AWARD OF EXCELLENCE" centered text
  ctx.save();
  ctx.fillStyle = '#FEF3C7';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1.5;
  ctx.font = '700 13.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AWARD OF', mx, my - 4);
  ctx.font = '800 13px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('EXCELLENCE', mx, my + 13);
  ctx.restore();

  // Bottom 3 small golden stars
  drawStar(mx - 17, my + 35, 5.2, 2.2);
  drawStar(mx, my + 39, 6.8, 2.8);
  drawStar(mx + 17, my + 35, 5.2, 2.2);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

/**
 * Generates an official, verifiable Landscape Certificate PDF matching the
 * crimson-and-gold Official Certificate design, populated with real DB data & QR code.
 */
export async function generateStudentCertificate(student, defaultInstituteName = 'Smart Attendance Institute') {
  if (!student) {
    throw new Error('Student data is missing');
  }

  const studentName = String(student.name || 'Valued Student').trim();
  const fatherName = student.fatherName ? String(student.fatherName).trim() : '';
  const rollText = student.rollNo ? `ROLL #${student.rollNo}` : '';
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

  const bgDataUrl = renderCertificateArtworkCanvas();

  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#111827', light: '#FFFFFF' },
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

  const width = doc.internal.pageSize.getWidth(); // 297
  const height = doc.internal.pageSize.getHeight(); // 210

  // 1. Official crimson-and-gold background artwork
  doc.addImage(bgDataUrl, 'PNG', 0, 0, width, height);

  // 2. Top institute subtitle above CERTIFICATE
  const centerX = width / 2 + 8; // balanced visually with left rosette medal
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(154, 107, 22); // Metallic Gold
  doc.setFontSize(9.5);
  doc.text(instituteName.toUpperCase(), centerX, 34, { align: 'center' });

  // 3. Hero Title: CERTIFICATE
  doc.setFont('times', 'bold');
  doc.setTextColor(24, 24, 27);
  doc.setFontSize(34);
  doc.text('CERTIFICATE', centerX, 49, { align: 'center' });

  // 4. Crimson Pill Ribbon: OF COMPLETION & MERIT
  const pillW = 68;
  const pillH = 8;
  doc.setFillColor(153, 27, 27); // #991B1B
  doc.roundedRect(centerX - pillW / 2, 52.5, pillW, pillH, 4, 4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text('OF COMPLETION & MERIT', centerX, 57.8, { align: 'center' });

  // 5. PROUDLY PRESENTED TO
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(31, 41, 55);
  doc.setFontSize(9.5);
  doc.text('PROUDLY PRESENTED TO', centerX, 71, { align: 'center' });

  // 6. Student Name + Horizontal Rule
  doc.setFont('times', 'bolditalic');
  doc.setTextColor(17, 24, 39);
  doc.setFontSize(26);
  doc.text(studentName, centerX, 84, { align: 'center' });

  doc.setDrawColor(55, 65, 81);
  doc.setLineWidth(0.55);
  doc.line(centerX - 56, 87, centerX + 56, 87);

  if (fatherName) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(75, 85, 99);
    doc.setFontSize(9);
    doc.text(`Son / Daughter of ${fatherName}`, centerX, 92.5, { align: 'center' });
  }

  // 7. Program / Class & Roll Number Highlight Line (replaces bold Lorem Ipsum)
  const progY = fatherName ? 102 : 99;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(31, 41, 55);
  doc.setFontSize(10.5);
  const subtitleLine = [className.toUpperCase(), rollText].filter(Boolean).join('  •  ');
  doc.text(subtitleLine, centerX, progY, { align: 'center' });

  // 8. Verified Academic & Attendance Citation Paragraph (replaces Lorem Ipsum paragraph)
  const attendanceDetail =
    totalDays > 0
      ? `${pct}% (${presentDays} of ${totalDays} days attended)`
      : `${pct}%`;

  const bodyText =
    `For successfully completing academic tenure at ${instituteName} with a verified official ` +
    `attendance standing of ${attendanceDetail}, demonstrating commendable punctuality, ` +
    `academic discipline, and exemplary conduct throughout the term.`;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.setFontSize(9.5);
  const wrapped = doc.splitTextToSize(bodyText, 165);
  doc.text(wrapped, centerX, progY + 7.5, { align: 'center', lineHeightFactor: 1.45 });

  // 9. Footer Row: DATE (Left) | QR VERIFY (Center) | SIGNATURE (Right)
  const footerLineY = 148;

  // Left: Date
  const issueDate = student.graduatedAt
    ? new Date(student.graduatedAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

  const dateCenterX = 76;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(31, 41, 55);
  doc.setFontSize(10);
  doc.text(issueDate, dateCenterX, footerLineY - 2.5, { align: 'center' });

  doc.setDrawColor(55, 65, 81);
  doc.setLineWidth(0.5);
  doc.line(dateCenterX - 24, footerLineY, dateCenterX + 24, footerLineY);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text('DATE', dateCenterX, footerLineY + 5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(153, 27, 27);
  doc.setFontSize(7.5);
  doc.text(`ID: ${certId}`, dateCenterX, footerLineY + 10, { align: 'center' });

  // Center: QR Verification
  const qrX = width / 2 - 9;
  const qrY = footerLineY - 12;
  if (qrDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(0.4);
    doc.roundedRect(qrX - 1.5, qrY - 1.5, 21, 21, 1.5, 1.5, 'FD');
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, 18, 18);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(75, 85, 99);
    doc.setFontSize(6.5);
    doc.text('SCAN TO VERIFY', width / 2, qrY + 23, { align: 'center' });
  }

  // Right: Real Authorized Signature
  const sigCenterX = width - 76;
  if (issuedByName) {
    doc.setFont('times', 'italic');
    doc.setTextColor(17, 24, 39);
    doc.setFontSize(13);
    doc.text(issuedByName, sigCenterX, footerLineY - 2.5, { align: 'center' });
  }

  doc.setDrawColor(55, 65, 81);
  doc.setLineWidth(0.5);
  doc.line(sigCenterX - 26, footerLineY, sigCenterX + 26, footerLineY);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text('SIGNATURE', sigCenterX, footerLineY + 5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(55, 65, 81);
  doc.setFontSize(7.5);
  doc.text(authorityTitle, sigCenterX, footerLineY + 10, { align: 'center' });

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

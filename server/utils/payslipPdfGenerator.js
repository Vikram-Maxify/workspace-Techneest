const PDFDocument = require('pdfkit');
// const QRCode = require('qrcode'); // Commented out — QR section disabled
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const SLIP_SECRET = process.env.AUTH_SECRET || crypto.randomBytes(32).toString('hex');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatIN(num, decimals = 0) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(num || 0));
}

function formatDateIN(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function numberToIndianWords(amount) {
  const num = Math.round(Math.abs(Number(amount || 0)));
  if (num === 0) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n) =>
    n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`;
  const threeDigits = (n) => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? ones[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`;
  };

  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const rest = num % 1000;

  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  return `Rupees ${parts.join(' ')} Only`;
}

function computeSlipSignature({ employeeId, year, month, netPayable, totalPayableDays }) {
  const raw = `${employeeId}|${year}|${month}|${Math.round(netPayable)}|${totalPayableDays}`;
  return crypto.createHmac('sha256', SLIP_SECRET).update(raw).digest('hex').slice(0, 12).toUpperCase();
}

function createVerificationToken({ employeeId, empId, year, month, netPayable, totalPayableDays }) {
  const sig = computeSlipSignature({ employeeId, year, month, netPayable, totalPayableDays });
  const payload = Buffer.from(
    JSON.stringify({ eid: String(employeeId), y: Number(year), m: Number(month), sig })
  ).toString('base64url');
  const displayId = `TN-${year}${String(month).padStart(2, '0')}-${empId}-${sig.slice(0, 8)}`;
  return { token: payload, displayId, sig };
}

function decodeVerificationToken(token) {
  try {
    const parsed = JSON.parse(Buffer.from(String(token), 'base64url').toString('utf8'));
    if (!parsed.eid || !parsed.y || !parsed.m || !parsed.sig) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function generatePayslipPdfBuffer(slip, { hrContact = {} } = {}) {
  const { employee, year, month, daysInMonth, breakdown } = slip;
  const monthName = MONTH_NAMES[Number(month) - 1] || '';

  // QR verification section commented out per user request
  // const { token, displayId } = createVerificationToken({ ... });

  // Locate Techneest logo
  const logoPaths = [
    path.join(__dirname, '..', '..', 'client', 'public', 'techneest-logo.png'),
    path.join(__dirname, '..', '..', 'Techneest-logo-caM0Gt_S.png'),
  ];
  const logoPath = logoPaths.find((p) => fs.existsSync(p));

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width; // 595.28
    const H = doc.page.height; // 841.89
    const M = 36;
    const CW = W - M * 2;

    // Top-right decorative soft accent shape
    doc.save();
    doc.path(`M ${W * 0.42} 0 C ${W * 0.62} 55, ${W * 0.82} 22, ${W} 68 L ${W} 0 Z`)
      .fillColor('#dbeafe')
      .fillOpacity(0.55)
      .fill();
    doc.restore();

    // Header: Logo + Divider + TECHNEEST
    let y = 30;
    if (logoPath) {
      try {
        doc.image(logoPath, M, y, { fit: [42, 42], align: 'center', valign: 'center' });
      } catch {
        // skip if logo fails
      }
    }
    doc.moveTo(M + 52, y + 4).lineTo(M + 52, y + 38).lineWidth(1.2).strokeColor('#94a3b8').stroke();
    doc.fillColor('#152d57').font('Helvetica-Bold').fontSize(20).text('TECHNEEST', M + 62, y + 3);
    doc.fillColor('#475569').font('Helvetica').fontSize(10).text('Employee Payroll & HR Department', M + 62, y + 26);

    // PAYSLIP Title Row
    y = 92;
    doc.roundedRect(M, y, 4.5, 36, 2).fill('#0d9488');
    doc.fillColor('#152d57').font('Helvetica-Bold').fontSize(20).text('PAYSLIP', M + 12, y);
    doc.fillColor('#475569').font('Helvetica').fontSize(11).text(`${monthName} ${year}`, M + 12, y + 22);

    // Status Pill
    const isPaid = slip.paymentStatus === 'Paid';
    const pillText = (slip.paymentStatus || 'Pending').toUpperCase();
    const pillW = 86;
    const pillX = W - M - pillW;
    doc.roundedRect(pillX, y + 6, pillW, 24, 12).fill(isPaid ? '#d1fae5' : '#fef3c7');
    doc.fillColor(isPaid ? '#047857' : '#b45309')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(pillText, pillX, y + 13, { width: pillW, align: 'center' });

    // Accent Divider Bar
    y = 140;
    const grad = doc.linearGradient(M, y, W - M, y);
    grad.stop(0, '#1d4ed8').stop(1, '#06b6d4');
    doc.roundedRect(M, y, CW, 3, 1.5).fill(grad);

    // Employee Details & Bank Details Cards
    y = 156;
    const gap = 14;
    const halfW = (CW - gap) / 2;
    const cardH = 128;

    const drawInfoCard = (x, title, rows) => {
      doc.roundedRect(x, y, halfW, cardH, 8).fillAndStroke('#ffffff', '#dbeafe');
      doc.save();
      doc.roundedRect(x, y, halfW, 26, 8).clip();
      doc.rect(x, y, halfW, 26).fill('#eff6ff');
      doc.restore();
      doc.moveTo(x, y + 26).lineTo(x + halfW, y + 26).lineWidth(0.8).strokeColor('#dbeafe').stroke();

      doc.fillColor('#152d57').font('Helvetica-Bold').fontSize(9.5).text(title, x + 12, y + 9);

      let ry = y + 36;
      for (const [label, value] of rows) {
        doc.fillColor('#475569').font('Helvetica').fontSize(9).text(label, x + 12, ry, { width: 88 });
        doc.fillColor('#64748b').text(':', x + 100, ry, { width: 8 });
        doc.fillColor('#0f172a')
          .font('Helvetica-Bold')
          .fontSize(9)
          .text(String(value || '-'), x + 109, ry, { width: halfW - 118, ellipsis: true });
        ry += 17;
      }
    };

    const acc = employee.accountDetails || {};
    drawInfoCard(M, 'EMPLOYEE DETAILS', [
      ['Employee Name', employee.name],
      ['Employee ID', employee.empId],
      ['Designation', employee.designation || 'Staff'],
      ['Joining Date', formatDateIN(employee.joiningDate)],
      ['Phone', employee.phone || '-'],
    ]);

    drawInfoCard(M + halfW + gap, 'BANK & PAYMENT DETAILS', [
      ['Bank Name', acc.bankName || '-'],
      ['Account Holder', acc.accountHolderName || employee.name],
      ['Account Number', acc.accountNumber || '-'],
      ['IFSC Code', acc.ifscCode || '-'],
      ['Branch', acc.branchName || '-'],
    ]);

    // Attendance Summary Card
    y = y + cardH + 14;
    const attCardH = 78;
    doc.roundedRect(M, y, CW, attCardH, 8).fillAndStroke('#ffffff', '#dbeafe');
    doc.save();
    doc.roundedRect(M, y, CW, 24, 8).clip();
    doc.rect(M, y, CW, 24).fill('#eff6ff');
    doc.restore();
    doc.moveTo(M, y + 24).lineTo(M + CW, y + 24).lineWidth(0.8).strokeColor('#dbeafe').stroke();
    doc.fillColor('#152d57').font('Helvetica-Bold').fontSize(9.5).text('ATTENDANCE SUMMARY', M + 12, y + 8);

    const attItems = [
      { label: 'Month', val: daysInMonth, bg: '#f8fafc', border: '#e2e8f0', color: '#0f172a' },
      { label: 'Present', val: breakdown.presentDays, bg: '#f8fafc', border: '#e2e8f0', color: '#0f172a' },
      { label: 'WFH', val: breakdown.wfhDays || 0, bg: '#f8fafc', border: '#e2e8f0', color: '#0f172a' },
      { label: 'Sundays', val: breakdown.paidSundays, bg: '#f8fafc', border: '#e2e8f0', color: '#0f172a' },
      { label: 'Holidays', val: breakdown.paidHolidays, bg: '#f8fafc', border: '#e2e8f0', color: '#0f172a' },
      { label: 'CL', val: breakdown.clDays, bg: '#f8fafc', border: '#e2e8f0', color: '#0f172a' },
      { label: 'Half Day', val: breakdown.halfDayPresentEquivalent, bg: '#f8fafc', border: '#e2e8f0', color: '#0f172a' },
      { label: 'Absent', val: breakdown.effectiveAbsentDays, bg: '#fef2f2', border: '#fecaca', color: '#dc2626' },
      { label: 'Payable', val: breakdown.totalPayableDays, bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' },
    ];

    const boxGap = 5;
    const boxW = (CW - 20 - boxGap * (attItems.length - 1)) / attItems.length;
    attItems.forEach((item, idx) => {
      const bx = M + 10 + idx * (boxW + boxGap);
      const by = y + 32;
      doc.roundedRect(bx, by, boxW, 38, 6).fillAndStroke(item.bg, item.border);
      doc.fillColor(item.color === '#0f172a' ? '#475569' : item.color)
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text(item.label, bx, by + 6, { width: boxW, align: 'center' });
      doc.fillColor(item.color)
        .font('Helvetica-Bold')
        .fontSize(12)
        .text(String(item.val), bx, by + 19, { width: boxW, align: 'center' });
    });

    y = y + attCardH + 14;

    // Sandwich note if applicable
    if (slip.sandwichedDays && slip.sandwichedDays.length > 0) {
      doc.roundedRect(M, y, CW, 22, 5).fillAndStroke('#fef2f2', '#fecaca');
      doc.fillColor('#991b1b')
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          `* Sandwich Rule applied on day(s): ${slip.sandwichedDays.map((s) => s.day).join(', ')} (counted under Absent).`,
          M + 10,
          y + 7
        );
      y += 30;
    }

    // Earnings vs Deductions Tables
    const edH = 128;
    const drawTableCard = (x, leftHead, rows, footLabel, footVal, footColor = '#152d57') => {
      doc.roundedRect(x, y, halfW, edH, 8).fillAndStroke('#ffffff', '#dbeafe');
      doc.save();
      doc.roundedRect(x, y, halfW, 26, 8).clip();
      doc.rect(x, y, halfW, 26).fill('#152d57');
      doc.restore();

      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9).text(leftHead, x + 10, y + 9);
      doc.text('AMOUNT (INR)', x + halfW - 95, y + 9, { width: 85, align: 'right' });

      let ry = y + 36;
      for (const [label, val, bold] of rows) {
        doc.fillColor('#1e293b').font('Helvetica').fontSize(9).text(label, x + 10, ry, { width: halfW - 95 });
        doc.fillColor('#0f172a')
          .font(bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(9)
          .text(String(val), x + halfW - 90, ry, { width: 80, align: 'right' });
        doc.moveTo(x + 8, ry + 16).lineTo(x + halfW - 8, ry + 16).lineWidth(0.5).strokeColor('#e2e8f0').stroke();
        ry += 22;
      }

      // Footer row
      const fy = y + edH - 26;
      doc.save();
      doc.roundedRect(x, fy, halfW, 26, 8).clip();
      doc.rect(x, fy, halfW, 26).fill('#eff6ff');
      doc.restore();
      doc.fillColor('#152d57').font('Helvetica-Bold').fontSize(9.5).text(footLabel, x + 10, fy + 8);
      doc.fillColor(footColor)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(footVal, x + halfW - 105, fy + 8, { width: 95, align: 'right' });
    };

    drawTableCard(
      M,
      'EARNINGS',
      [
        ['Monthly Base Salary', `Rs. ${formatIN(slip.monthlySalary)}`, false],
        [`Per-Day Rate (/${daysInMonth} days)`, `Rs. ${formatIN(slip.perDaySalary, 2)}`, false],
        [`Earned (${breakdown.totalPayableDays} payable days)`, `Rs. ${formatIN(Math.round(slip.calculatedSalary))}`, true],
      ],
      'Gross Earned',
      `Rs. ${formatIN(Math.round(slip.calculatedSalary), 2)}`
    );

    drawTableCard(
      M + halfW + gap,
      'DEDUCTIONS',
      [
        ['Absent / Leave Adjustment', slip.deductionAmount > 0 ? `Rs. ${formatIN(Math.round(slip.deductionAmount))}` : '0', false],
        ['Salary Advance', slip.advance > 0 ? `Rs. ${formatIN(slip.advance)}` : '0', false],
        ['Other Deductions', '0', false],
      ],
      'Total Advance Deducted',
      `Rs. ${formatIN(slip.advance || 0, 2)}`,
      '#dc2626'
    );

    // Net Payable Emerald Banner
    y = y + edH + 16;
    const netH = 66;
    const netGrad = doc.linearGradient(M, y, W - M, y);
    netGrad.stop(0, '#065f46').stop(0.65, '#059669').stop(1, '#10b981');
    doc.roundedRect(M, y, CW, netH, 10).fill(netGrad);

    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(11).text('NET PAYABLE SALARY', M + 18, y + 14);
    doc.fillColor('#d1fae5')
      .font('Helvetica')
      .fontSize(9.5)
      .text(numberToIndianWords(Math.round(slip.netPayable)), M + 18, y + 32, { width: CW - 200 });

    doc.moveTo(W - M - 165, y + 14).lineTo(W - M - 165, y + netH - 14).lineWidth(1).strokeColor('#6ee7b7').stroke();
    doc.fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(20)
      .text(`Rs. ${formatIN(Math.round(slip.netPayable), 2)}`, W - M - 158, y + 21, {
        width: 145,
        align: 'right',
      });

    // HR Contact Details Box (if configured by Admin)
    const hrEmail = (hrContact.hrEmail || '').trim();
    const hrPhone = (hrContact.hrPhone || '').trim();
    if (hrEmail || hrPhone) {
      y = y + netH + 18;
      doc.roundedRect(M, y, CW, 42, 8).fillAndStroke('#f8fafc', '#dbeafe');
      doc.fillColor('#152d57')
        .font('Helvetica-Bold')
        .fontSize(9)
        .text('HR DEPARTMENT CONTACT', M + 14, y + 9);
      const contactParts = [];
      if (hrEmail) contactParts.push(`Email: ${hrEmail}`);
      if (hrPhone) contactParts.push(`Phone: ${hrPhone}`);
      doc.fillColor('#334155')
        .font('Helvetica')
        .fontSize(9)
        .text(contactParts.join('    |    '), M + 14, y + 23, { width: CW - 28 });
    }

    // Signatures & Footer (pinned nicely near bottom of A4)
    const sigY = H - 92;
    doc.moveTo(M, sigY).lineTo(M + 145, sigY).lineWidth(0.9).strokeColor('#64748b').stroke();
    doc.fillColor('#334155')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('Employee Signature', M, sigY + 6, { width: 145, align: 'center' });

    doc.fillColor('#64748b')
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        `Generated on ${formatDateIN(new Date().toISOString())}\nTechneest Employee Management System`,
        M + 155,
        sigY - 6,
        { width: CW - 310, align: 'center', lineGap: 3 }
      );

    doc.moveTo(W - M - 145, sigY).lineTo(W - M, sigY).lineWidth(0.9).strokeColor('#64748b').stroke();
    doc.fillColor('#334155')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('Authorized Signature', W - M - 145, sigY + 6, { width: 145, align: 'center' });

    // Bottom Wave Bar
    const botGrad = doc.linearGradient(0, H - 24, W, H - 24);
    botGrad.stop(0, '#152d57').stop(0.6, '#0284c7').stop(1, '#14b8a6');
    doc.path(`M 0 ${H - 12} C ${W * 0.25} ${H + 4}, ${W * 0.6} ${H - 28}, ${W} ${H - 14} L ${W} ${H} L 0 ${H} Z`)
      .fill(botGrad);

    doc.end();
  });
}

module.exports = {
  generatePayslipPdfBuffer,
  createVerificationToken,
  decodeVerificationToken,
  computeSlipSignature,
};

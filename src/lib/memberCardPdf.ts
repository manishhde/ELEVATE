import { jsPDF } from 'jspdf';
import type { PaymentRecord, StudentRecord } from '../types/gym';
import {
  calculateBmi,
  calculateDues,
  calculateRemainingDays,
  deriveMembershipStatus,
  formatDisplayDate,
  getTodayDateString,
} from './gymLogic';

/** ASCII-safe Indian Rupee formatter for standard PDF fonts (which lack the Unicode ₹ glyph). */
function formatPdfINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(safe)}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function detectImageFormat(dataUrl: string): 'JPEG' | 'PNG' | 'WEBP' | null {
  const lower = dataUrl.slice(0, 32).toLowerCase();
  if (lower.includes('image/png')) return 'PNG';
  if (lower.includes('image/jpeg') || lower.includes('image/jpg')) return 'JPEG';
  if (lower.includes('image/webp')) return 'WEBP';
  return null;
}

function drawFooter(doc: jsPDF, studentId: string, pageWidth: number, pageHeight: number, pageNum: number, totalPages: number) {
  const footerY = pageHeight - 10;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(10, footerY - 3, pageWidth - 10, footerY - 3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('Elevate Gym  |  Member Details & ID Card', 10, footerY + 1);
  doc.text(`ID: ${studentId}  ·  Page ${pageNum} of ${totalPages}`, pageWidth - 10, footerY + 1, {
    align: 'right',
  });
}

/**
 * Generates and auto-downloads a print-ready A5 (148 x 210 mm) PDF card
 * containing all details for the given student.
 */
export function downloadStudentCardA5Pdf(
  student: StudentRecord,
  studentPayments: PaymentRecord[],
  todayStr: string = getTodayDateString()
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 148 mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210 mm
  const margin = 10;
  const contentW = pageWidth - margin * 2; // 128 mm

  const status = deriveMembershipStatus(student, todayStr);
  const dueAmount = calculateDues(student.totalFee, student.amountPaid);
  const daysLeft = calculateRemainingDays(student.expiryDate, todayStr);
  const bmi = calculateBmi(student.heightCm, student.weightKg);

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-950
  doc.rect(0, 0, pageWidth, 25, 'F');
  doc.setFillColor(234, 88, 12); // orange-600 accent bar
  doc.rect(0, 25, pageWidth, 1.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('ELEVATE GYM', margin, 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text('MEMBER ADMISSION & DETAILS CARD', margin, 17.5);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(student.studentId, pageWidth - margin, 11.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(`Issued: ${formatDisplayDate(todayStr)}`, pageWidth - margin, 17.5, { align: 'right' });

  // Member Identity Row
  let y = 33;
  const avatarSize = 21;

  let photoDrawn = false;
  if (student.profilePhotoUrl && student.profilePhotoUrl.startsWith('data:image/')) {
    const fmt = detectImageFormat(student.profilePhotoUrl);
    if (fmt) {
      try {
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.3);
        doc.roundedRect(margin, y, avatarSize, avatarSize, 2, 2, 'S');
        doc.addImage(student.profilePhotoUrl, fmt, margin + 0.3, y + 0.3, avatarSize - 0.6, avatarSize - 0.6);
        photoDrawn = true;
      } catch {
        photoDrawn = false;
      }
    }
  }

  if (!photoDrawn) {
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(margin, y, avatarSize, avatarSize, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text(getInitials(student.fullName), margin + avatarSize / 2, y + 12.8, { align: 'center' });
  }

  const infoX = margin + avatarSize + 4.5;
  const maxInfoW = pageWidth - margin - infoX;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  const nameLines = doc.splitTextToSize(student.fullName, maxInfoW - 26);
  doc.text(nameLines[0], infoX, y + 6);

  // Status badge on top right of identity row
  let badgeBg: [number, number, number] = [236, 253, 245];
  let badgeFg: [number, number, number] = [4, 120, 87];
  if (status === 'Expiring Soon') {
    badgeBg = [255, 251, 235];
    badgeFg = [180, 83, 9];
  } else if (status === 'Expired') {
    badgeBg = [254, 242, 242];
    badgeFg = [185, 28, 28];
  } else if (status === 'Inactive' || status === 'Pending Approval') {
    badgeBg = [241, 245, 249];
    badgeFg = [71, 85, 105];
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  const badgeLabel = status.toUpperCase();
  const badgeW = doc.getTextWidth(badgeLabel) + 6;
  doc.setFillColor(...badgeBg);
  doc.roundedRect(pageWidth - margin - badgeW, y + 1.5, badgeW, 5.8, 1.4, 1.4, 'F');
  doc.setTextColor(...badgeFg);
  doc.text(badgeLabel, pageWidth - margin - badgeW / 2, y + 5.3, { align: 'center' });

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Member ID: ${student.studentId}`, infoX, y + 11.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Joined: ${formatDisplayDate(student.joiningDate)}  ·  Age: ${student.age} yrs`, infoX, y + 17.2);

  y += avatarSize + 6;

  // Helper to draw section header
  const sectionHeader = (title: string, yy: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(title.toUpperCase(), margin, yy);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, yy + 1.5, pageWidth - margin, yy + 1.5);
    return yy + 5.5;
  };

  // Personal & Contact Details Box
  y = sectionHeader('Personal & Contact Details', y);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y - 1, contentW, 18, 1.5, 1.5, 'FD');

  const drawField = (label: string, value: string, x: number, yy: number, w: number, mono = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(label, x, yy);
    doc.setFont(mono ? 'courier' : 'helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    const clipped = doc.splitTextToSize(value || '—', w);
    doc.text(clipped[0], x, yy + 4);
  };

  const colW = contentW / 2 - 6;
  drawField('Mobile Number', student.phone || '—', margin + 3.5, y + 3.5, colW, true);
  drawField('Email Address', student.email || '—', margin + contentW / 2 + 1, y + 3.5, colW, false);
  drawField('Age', `${student.age} years`, margin + 3.5, y + 11.2, colW, false);
  drawField('Joining Date', formatDisplayDate(student.joiningDate), margin + contentW / 2 + 1, y + 11.2, colW, true);

  y += 22.5;

  // Body & Fitness Profile
  y = sectionHeader('Body & Fitness Profile', y);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y - 1, contentW, 12.5, 1.5, 1.5, 'FD');

  const thirdW = contentW / 3;
  drawField(
    'Height',
    student.heightCm ? `${student.heightCm} cm` : '—',
    margin + 3.5,
    y + 3.8,
    thirdW - 5,
    true
  );
  const weightText = student.weightKg
    ? bmi
      ? `${student.weightKg} kg (BMI ${bmi.value})`
      : `${student.weightKg} kg`
    : '—';
  drawField('Weight', weightText, margin + thirdW + 1, y + 3.8, thirdW - 3, false);
  drawField('Fitness Goal', student.goal || '—', margin + thirdW * 2 + 1, y + 3.8, thirdW - 4, false);

  y += 15;

  // Medical Condition (if present)
  if (student.medicalCondition) {
    const isActiveMed = student.medicalCondition.trim().toLowerCase() !== 'none';
    const medLines = doc.splitTextToSize(`Medical Condition: ${student.medicalCondition}`, contentW - 7);
    const boxH = Math.max(8, medLines.length * 4 + 3.5);
    if (isActiveMed) {
      doc.setFillColor(255, 251, 235);
      doc.setDrawColor(252, 211, 77);
      doc.setTextColor(120, 53, 15);
    } else {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setTextColor(71, 85, 105);
    }
    doc.roundedRect(margin, y - 1, contentW, boxH, 1.4, 1.4, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.text(medLines, margin + 3.5, y + 3.6);
    y += boxH + 3.5;
  } else {
    y += 1.5;
  }

  // Membership Plan Details
  y = sectionHeader('Membership Plan', y);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y - 1, contentW, 18.5, 1.5, 1.5, 'FD');

  const durationLabel = `${student.planDurationMonths} ${student.planDurationMonths === 1 ? 'month' : 'months'}`;
  const remainingLabel =
    daysLeft < 0
      ? `Expired (${Math.abs(daysLeft)}d ago)`
      : daysLeft === 0
      ? 'Expires today'
      : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;

  drawField('Selected Plan', student.planName, margin + 3.5, y + 3.5, colW, false);
  drawField('Duration', durationLabel, margin + contentW / 2 + 1, y + 3.5, colW, false);
  drawField(
    'Validity Period',
    `${formatDisplayDate(student.startDate)} - ${formatDisplayDate(student.expiryDate)}`,
    margin + 3.5,
    y + 11.4,
    contentW / 2 + 6,
    false
  );
  drawField('Remaining Days', remainingLabel, margin + contentW / 2 + 12, y + 11.4, colW - 10, false);

  y += 23;

  // Fee & Payment Summary
  y = sectionHeader('Fee & Payment Summary', y);
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y - 1, contentW, 14.5, 1.5, 1.5, 'FD');

  const feeColW = contentW / 4;
  drawField('Total Fee', formatPdfINR(student.totalFee), margin + 3.2, y + 4.1, feeColW - 4, true);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text('Amount Paid', margin + feeColW + 1, y + 4.1);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(4, 120, 87);
  doc.text(formatPdfINR(student.amountPaid), margin + feeColW + 1, y + 8.1);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text('Remaining Due', margin + feeColW * 2 + 1, y + 4.1);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  if (dueAmount > 0) doc.setTextColor(180, 83, 9);
  else doc.setTextColor(51, 65, 85);
  doc.text(formatPdfINR(dueAmount), margin + feeColW * 2 + 1, y + 8.1);

  drawField('Payment Method', student.paymentMethod, margin + feeColW * 3 + 1, y + 4.1, feeColW - 3, false);

  y += 19;

  // Notes (optional)
  if (student.notes) {
    y = sectionHeader('Notes', y);
    const noteLines = doc.splitTextToSize(student.notes, contentW - 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(51, 65, 85);
    doc.text(noteLines, margin + 1, y + 1);
    y += noteLines.length * 3.8 + 4;
  }

  // Payment Receipts Table
  y = sectionHeader(`Payment Receipts (${studentPayments.length})`, y);

  if (studentPayments.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('No payment receipts recorded yet.', margin + 1, y + 2);
  } else {
    const drawTableHeader = (yy: number) => {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, yy - 1, contentW, 6.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text('Receipt', margin + 2, yy + 3);
      doc.text('Date', margin + 32, yy + 3);
      doc.text('Type', margin + 58, yy + 3);
      doc.text('Method', margin + 84, yy + 3);
      doc.text('Amount', pageWidth - margin - 2, yy + 3, { align: 'right' });
      return yy + 6.5;
    };

    y = drawTableHeader(y);

    for (const p of studentPayments) {
      if (y > pageHeight - 20) {
        doc.addPage('a5', 'portrait');
        y = 14;
        y = sectionHeader(`Payment Receipts (continued)`, y);
        y = drawTableHeader(y);
      }

      doc.setFont('courier', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(51, 65, 85);
      doc.text(p.receiptNo, margin + 2, y + 3);
      doc.text(formatDisplayDate(p.date), margin + 32, y + 3);

      doc.setFont('helvetica', 'normal');
      doc.text(p.type, margin + 58, y + 3);
      doc.text(p.method, margin + 84, y + 3);

      doc.setFont('courier', 'bold');
      doc.setTextColor(4, 120, 87);
      doc.text(formatPdfINR(p.amount), pageWidth - margin - 2, y + 3, { align: 'right' });

      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.25);
      doc.line(margin, y + 4.8, pageWidth - margin, y + 4.8);
      y += 6.2;
    }
  }

  // Footers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawFooter(doc, student.studentId, pageWidth, pageHeight, i, totalPages);
  }

  const filename = `elevate-gym-${student.studentId}-card.pdf`;
  doc.save(filename);
  return filename;
}

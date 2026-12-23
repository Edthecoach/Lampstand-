import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';

export interface QrShareOptions {
  url: string;
  heading?: string;
  subheading?: string;
  inviteCode?: string;
}

/**
 * Generates a crisp PNG data URL for a scannable QR code with a guaranteed white quiet zone.
 */
export async function generateQrDataUrl(url: string, width = 512): Promise<string> {
  const cleaned = url.trim();
  if (!cleaned) {
    throw new Error('Please enter a valid link to generate a QR code.');
  }
  return QRCode.toDataURL(cleaned, {
    width,
    margin: 3,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#141413',
      light: '#FFFFFF',
    },
  });
}

/**
 * Downloads a high-resolution PNG of the QR code (1024x1024) ready for slides, bulletins, or messaging.
 */
export async function downloadQrPng(url: string, filenameBase = 'lampstand-qr'): Promise<void> {
  const dataUrl = await generateQrDataUrl(url, 1024);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${filenameBase}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generates a clean, printable 1-page editorial PDF flyer featuring the QR code
 * and a brief 4-step getting-started guide for churches, classrooms, and small groups.
 */
export async function exportQrFlyerPdf(options: QrShareOptions): Promise<void> {
  const { url, heading, subheading, inviteCode } = options;
  const qrDataUrl = await generateQrDataUrl(url, 900);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;
  const marginX = 64;

  // Header
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(110, 105, 98);
  doc.text('LAMPSTAND · BIBLE READING, STUDY & SMALL GROUPS', centerX, 64, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(26, 25, 23);
  const titleText = heading?.trim() || 'Read & Study Scripture Together';
  doc.text(titleText, centerX, 102, { align: 'center', maxWidth: pageWidth - marginX * 2 });

  if (subheading?.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(87, 83, 78);
    doc.text(subheading.trim(), centerX, 128, {
      align: 'center',
      maxWidth: pageWidth - marginX * 2,
    });
  }

  // Hairline rule
  doc.setDrawColor(220, 215, 206);
  doc.setLineWidth(0.75);
  doc.line(marginX, 148, pageWidth - marginX, 148);

  // Centered QR Frame
  const qrSize = 230;
  const qrX = centerX - qrSize / 2;
  const qrY = 176;

  doc.setDrawColor(214, 209, 198);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28, 12, 12, 'FD');
  doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

  let cursorY = qrY + qrSize + 38;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(29, 77, 60);
  doc.text('Point your phone camera at the code above to open Lampstand', centerX, cursorY, {
    align: 'center',
  });

  cursorY += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(110, 105, 98);
  doc.text(url, centerX, cursorY, { align: 'center', maxWidth: pageWidth - marginX * 2 });

  if (inviteCode?.trim()) {
    cursorY += 32;
    doc.setFillColor(243, 241, 236);
    doc.setDrawColor(214, 209, 198);
    doc.roundedRect(centerX - 140, cursorY - 18, 280, 38, 8, 8, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(95, 90, 84);
    doc.text('SMALL GROUP INVITE CODE', centerX, cursorY - 4, { align: 'center' });
    doc.setFont('courier', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(26, 25, 23);
    doc.text(inviteCode.trim().toUpperCase(), centerX, cursorY + 12, { align: 'center' });
    cursorY += 20;
  }

  // Quick 4-step How-to-Use section
  cursorY += 34;
  doc.setDrawColor(220, 215, 206);
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
  cursorY += 28;

  doc.setFont('times', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(26, 25, 23);
  doc.text('How to Get Started in 60 Seconds', marginX, cursorY);
  cursorY += 22;

  const steps = [
    [
      '01. Open & Read',
      'No account required to begin reading. Compare WEB, KJV, and BSB translations side by side or tap any verse to highlight, copy, or add a note.',
    ],
    [
      '02. Personalize Your Journey',
      'Sign in with email or Google to sync your reading position, highlights, and notes privately across your phone and computer.',
    ],
    [
      '03. Follow Plans & Learn',
      'Explore the Start Here beginner path or join a gentle daily reading plan with catch-up options and audio playback.',
    ],
    [
      '04. Join a Small Group',
      'Open the Groups tab and enter your leader’s invite code to share reading plans, study questions, and private group prayers.',
    ],
  ];

  for (const [stepTitle, stepDesc] of steps) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(29, 77, 60);
    doc.text(stepTitle, marginX, cursorY);
    cursorY += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(72, 68, 63);
    const wrapped = doc.splitTextToSize(stepDesc, pageWidth - marginX * 2) as string[];
    doc.text(wrapped, marginX, cursorY);
    cursorY += wrapped.length * 13 + 12;
  }

  // Footer note
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(125, 120, 114);
  doc.text(
    'Private by default · Scripture rendered verbatim from public-domain WEB, KJV, and BSB sources.',
    centerX,
    doc.internal.pageSize.getHeight() - 36,
    { align: 'center' }
  );

  doc.save('lampstand-share-handout.pdf');
}

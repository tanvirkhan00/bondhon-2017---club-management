import jsPDF from 'jspdf';
import { ClubFormConfig } from '../types';
import { toBengaliNumber } from './clubConfigStore';

export const JOIN_FORM_PAGE_1_URL = '/assets/aistudio/Club_Form_1.jpg_dfd8deb7.jpeg';
export const JOIN_FORM_PAGE_2_URL = '/assets/aistudio/Club_Form_2.jpg_8a210a26.jpeg';

const FONT_STACK = "'Hind Siliguri', 'Noto Sans Bengali', 'SolaimanLipi', 'Kalpurush', system-ui, -apple-system, sans-serif";

async function loadImageAsDataUrl(
  url: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load form image: ${url}`);
  }
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read form image'));
    reader.readAsDataURL(blob);
  });

  const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    img.onerror = () => reject(new Error('Failed to decode form image'));
    img.src = dataUrl;
  });

  return { dataUrl, ...dimensions };
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Produces grammatically accurate Bengali possessive signature labels:
 * - সভাপতি -> সভাপতির স্বাক্ষর
 * - সাধারণ সম্পাদক -> সাধারণ সম্পাদকের স্বাক্ষর
 * - কোষাধ্যক্ষ -> কোষাধ্যক্ষের স্বাক্ষর
 */
export function formatRoleSignatureLabel(role: string): string {
  const clean = String(role || '').trim();
  if (!clean) return 'স্বাক্ষর';
  if (clean.endsWith('র') || clean.endsWith('ের')) {
    return `${clean} স্বাক্ষর`;
  }
  const vowelEndings = ['া', 'ি', 'ী', 'ু', 'ূ', 'ে', 'ৈ', 'ো', 'ৌ'];
  const possessive = vowelEndings.some((v) => clean.endsWith(v))
    ? `${clean}র`
    : `${clean}ের`;
  return `${possessive} স্বাক্ষর`;
}

/**
 * Renders either Page 1 (Admission Form) or Page 2 (Rules & Signatories)
 * of the dynamic Bondhon 2017 join form onto a crisp A4 HTML5 Canvas
 * so Bengali Unicode shapes accurately with zero font garbling.
 */
export function renderDynamicJoinFormPageCanvas(
  config: ClubFormConfig,
  page: 1 | 2
): HTMLCanvasElement {
  const W = 1240; // A4 @ 150 DPI
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // White print canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Subtle double cooperative border
  ctx.strokeStyle = '#0F1B33';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  ctx.strokeStyle = '#D6AC62';
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 52, W - 104, H - 104);

  // Top Header Band
  const headerGrad = ctx.createLinearGradient(52, 52, W - 52, 210);
  headerGrad.addColorStop(0, '#0F1B33');
  headerGrad.addColorStop(1, '#1E3A8A');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(52, 52, W - 104, 160);

  // Gold accent bar under header
  ctx.fillStyle = '#D6AC62';
  ctx.fillRect(52, 212, W - 104, 6);

  // Club Title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 40px ${FONT_STACK}`;
  ctx.fillText(config.clubName, W / 2, 114);

  ctx.fillStyle = '#FDE68A';
  ctx.font = `500 22px ${FONT_STACK}`;
  ctx.fillText(config.clubSubtitle, W / 2, 152);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 18px ${FONT_STACK}`;
  ctx.fillText(`${config.address} · স্থাপিত: ${config.establishedDate}`, W / 2, 188);

  const left = 84;
  const right = W - 84;
  const contentW = right - left;

  if (page === 1) {
    // Form Title Pill
    const titleText = config.formTitle || 'সদস্য ভর্তি ফর্ম';
    ctx.font = `700 30px ${FONT_STACK}`;
    const pillW = Math.max(300, ctx.measureText(titleText).width + 80);
    drawRoundedRect(ctx, (W - pillW) / 2, 240, pillW, 56, 12);
    ctx.fillStyle = '#EFF6FF';
    ctx.fill();
    ctx.strokeStyle = '#1D4ED8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#1E3A8A';
    ctx.textAlign = 'center';
    ctx.fillText(titleText, W / 2, 279);

    // Member Code Box (left) & Passport Photo Box (right)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F1B33';
    ctx.font = `700 22px ${FONT_STACK}`;
    ctx.fillText('সদস্য নং :', left, 355);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(left + 115, 323, 210, 44);

    ctx.fillStyle = '#475569';
    ctx.font = `600 18px ${FONT_STACK}`;
    ctx.fillText(
      `ভর্তি ফি: ৳${toBengaliNumber(config.admissionFeePerShare)} / নাম  ·  মাসিক চাঁদা: ৳${toBengaliNumber(config.monthlyFeePerShare)} / শেয়ার`,
      left,
      405
    );

    // Photo frame
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(right - 165, 246, 165, 195);
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `500 17px ${FONT_STACK}`;
    ctx.fillText('সদস্যের', right - 82, 330);
    ctx.fillText('পাসপোর্ট সাইজ', right - 82, 356);
    ctx.fillText('রঙিন ছবি', right - 82, 382);

    // Dynamic Form Fields
    let y = 472;
    const fields = config.formFields || [];
    let halfIndex = 0;

    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (y > 1060) break;

      if (f.width === 'half') {
        const colW = (contentW - 36) / 2;
        const x = halfIndex % 2 === 0 ? left : left + colW + 36;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0F1B33';
        ctx.font = `600 20px ${FONT_STACK}`;
        ctx.fillText(`${f.label} :`, x, y);
        const labelW = Math.min(colW * 0.52, ctx.measureText(`${f.label} :`).width + 12);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + labelW, y + 6);
        ctx.lineTo(x + colW, y + 6);
        ctx.stroke();

        if (halfIndex % 2 === 1 || i === fields.length - 1 || fields[i + 1]?.width !== 'half') {
          y += 50;
          halfIndex = 0;
        } else {
          halfIndex += 1;
        }
      } else {
        halfIndex = 0;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0F1B33';
        ctx.font = `600 20px ${FONT_STACK}`;
        ctx.fillText(`${f.label} :`, left, y);
        const labelW = Math.min(340, ctx.measureText(`${f.label} :`).width + 14);
        if (f.subLabel) {
          ctx.fillStyle = '#475569';
          ctx.font = `500 17px ${FONT_STACK}`;
          ctx.fillText(f.subLabel, left + labelW, y);
        } else {
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(left + labelW, y + 6);
          ctx.lineTo(right, y + 6);
          ctx.stroke();
        }
        y += f.subLabel ? 52 : 48;
      }
    }

    // Nominee Table Section
    const nomY = Math.max(y + 18, 1040);
    const nomTitle = config.nomineeSectionTitle || 'উত্তরাধিকারী / নমিনীর বিবরণ ও অংশ';
    ctx.fillStyle = '#0F1B33';
    drawRoundedRect(ctx, (W - 470) / 2, nomY, 470, 42, 8);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 21px ${FONT_STACK}`;
    ctx.fillText(nomTitle, W / 2, nomY + 29);

    const cols = config.nomineeColumns?.length ? config.nomineeColumns : ['নং', 'নাম', 'সম্পর্ক', 'আইডি নং', 'জন্ম তারিখ', 'প্রাপ্য অংশ'];
    const tableTop = nomY + 54;
    const rowH = 44;
    const colWidths =
      cols.length === 6
        ? [contentW * 0.08, contentW * 0.27, contentW * 0.16, contentW * 0.2, contentW * 0.15, contentW * 0.14]
        : cols.map(() => contentW / cols.length);

    // Table header
    ctx.fillStyle = '#EFF3F9';
    ctx.fillRect(left, tableTop, contentW, rowH);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(left, tableTop, contentW, rowH * 3);

    let cx = left;
    cols.forEach((col, idx) => {
      const cw = colWidths[idx];
      ctx.beginPath();
      ctx.moveTo(cx, tableTop);
      ctx.lineTo(cx, tableTop + rowH * 3);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0F1B33';
      ctx.font = `700 18px ${FONT_STACK}`;
      ctx.fillText(col, cx + cw / 2, tableTop + 29);
      cx += cw;
    });

    for (let r = 1; r <= 2; r++) {
      const ry = tableTop + rowH * r;
      ctx.beginPath();
      ctx.moveTo(left, ry);
      ctx.lineTo(right, ry);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#334155';
      ctx.font = `600 18px ${FONT_STACK}`;
      ctx.fillText(toBengaliNumber(`0${r}`), left + colWidths[0] / 2, ry + 29);
    }

    // Declaration Paragraph
    const declY = tableTop + rowH * 3 + 48;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1E293B';
    ctx.font = `500 20px ${FONT_STACK}`;
    const declLines = wrapCanvasText(ctx, config.declarationText, contentW);
    declLines.forEach((line, idx) => {
      ctx.fillText(line, left, declY + idx * 32);
    });

    // Member signature + Committee signatures
    const sigY = Math.min(H - 125, declY + declLines.length * 32 + 95);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(left, sigY - 58);
    ctx.lineTo(left + 250, sigY - 58);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F1B33';
    ctx.font = `700 19px ${FONT_STACK}`;
    ctx.fillText('সদস্যের স্বাক্ষর ও তারিখ', left + 125, sigY - 28);

    const sigs = config.signatories?.length ? config.signatories : [];
    if (sigs.length > 0) {
      const gap = contentW / sigs.length;
      sigs.forEach((s, idx) => {
        const scx = left + gap * idx + gap / 2;
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(scx - 115, sigY + 12);
        ctx.lineTo(scx + 115, sigY + 12);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#0F1B33';
        ctx.font = `700 19px ${FONT_STACK}`;
        ctx.fillText(formatRoleSignatureLabel(s.role), scx, sigY + 38);
        ctx.fillStyle = '#1E3A8A';
        ctx.font = `700 20px ${FONT_STACK}`;
        ctx.fillText(s.name, scx, sigY + 64);
      });
    }

    // Footer page number
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `500 15px ${FONT_STACK}`;
    ctx.fillText(`পৃষ্ঠা ১ / ২  ·  ${config.clubName}`, W / 2, H - 64);
  } else {
    // PAGE 2 — RULES & CONSTITUTION
    const rulesTitle = config.rulesTitle || 'সমিতির নিয়মাবলী ও অঙ্গীকারনামা';
    ctx.font = `700 28px ${FONT_STACK}`;
    const pillW = Math.max(380, ctx.measureText(rulesTitle).width + 80);
    drawRoundedRect(ctx, (W - pillW) / 2, 240, pillW, 54, 12);
    ctx.fillStyle = '#FFFBEB';
    ctx.fill();
    ctx.strokeStyle = '#D6AC62';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#92400E';
    ctx.textAlign = 'center';
    ctx.fillText(rulesTitle, W / 2, 277);

    // Quick Policy Strip
    const stripY = 316;
    const stripItems = [
      `মাসিক চাঁদা: ৳${toBengaliNumber(config.monthlyFeePerShare)} / শেয়ার`,
      `শেষ তারিখ: প্রতি মাসের ${toBengaliNumber(config.dueDeadlineDay)} তারিখ`,
      `বিলম্ব জরিমানা: ৳${toBengaliNumber(config.lateFinePerShare)} / শেয়ার`,
      `ভর্তি / নাম বৃদ্ধি ফি: ৳${toBengaliNumber(config.admissionFeePerShare)}`,
    ];
    const boxW = (contentW - 30) / 4;
    stripItems.forEach((label, idx) => {
      const bx = left + idx * (boxW + 10);
      drawRoundedRect(ctx, bx, stripY, boxW, 44, 8);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = idx === 3 ? '#92400E' : '#0F1B33';
      ctx.font = `700 15px ${FONT_STACK}`;
      ctx.fillText(label, bx + boxW / 2, stripY + 28);
    });

    // Rule Clauses — dynamically measure so ALL clauses fit cleanly above signatures
    const clauses = config.ruleClauses || [];
    const sigY = H - 132;
    const startY = 390;
    const maxBottomY = sigY - 52;
    const availableH = Math.max(400, maxBottomY - startY);

    let titleFontSize = 18.5;
    let bodyFontSize = 17;
    let lineH = 24;
    let cardGap = 11;
    let cardPadTop = 28;
    let cardPadBottom = 12;

    const measureClauses = (
      tSize: number,
      bSize: number,
      lHeight: number,
      gap: number,
      padT: number,
      padB: number
    ) => {
      ctx.font = `500 ${bSize}px ${FONT_STACK}`;
      const layouts = clauses.map((c) => {
        const titleLine = `${c.bnNumber || toBengaliNumber(c.number)}। ${c.title}`;
        const bodyLines = wrapCanvasText(ctx, c.body, contentW - 56);
        const cardH = Math.max(54, padT + bodyLines.length * lHeight + padB);
        return { clause: c, titleLine, bodyLines, cardH };
      });
      const totalH = layouts.reduce((acc, item) => acc + item.cardH + gap, 0);
      return { layouts, totalH };
    };

    let layout = measureClauses(
      titleFontSize,
      bodyFontSize,
      lineH,
      cardGap,
      cardPadTop,
      cardPadBottom
    );

    if (layout.totalH > availableH) {
      const compactSteps = [
        [17.5, 16, 22, 9, 26, 10],
        [16.5, 15, 20.5, 8, 24, 9],
        [15.5, 14, 19, 7, 22, 8],
        [14.5, 13, 17.5, 6, 20, 7],
      ];
      for (const [ts, bs, lh, g, pt, pb] of compactSteps) {
        titleFontSize = ts;
        bodyFontSize = bs;
        lineH = lh;
        cardGap = g;
        cardPadTop = pt;
        cardPadBottom = pb;
        layout = measureClauses(ts, bs, lh, g, pt, pb);
        if (layout.totalH <= availableH) break;
      }
    }

    let y = startY;
    for (const item of layout.layouts) {
      const { clause: c, titleLine, bodyLines, cardH } = item;
      const boxTop = y - 16;

      if (c.highlight === 'rose' || c.highlight === 'amber' || c.highlight === 'blue') {
        drawRoundedRect(ctx, left, boxTop, contentW, cardH, 8);
        ctx.fillStyle =
          c.highlight === 'rose'
            ? '#FFF1F2'
            : c.highlight === 'amber'
              ? '#FFFBEB'
              : '#EFF6FF';
        ctx.fill();
        ctx.fillStyle =
          c.highlight === 'rose'
            ? '#E11D48'
            : c.highlight === 'amber'
              ? '#D97706'
              : '#1D4ED8';
        ctx.fillRect(left, boxTop, 6, cardH);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#0F1B33';
      ctx.font = `700 ${titleFontSize}px ${FONT_STACK}`;
      ctx.fillText(titleLine, left + 18, boxTop + cardPadTop - 4);

      ctx.fillStyle = '#334155';
      ctx.font = `500 ${bodyFontSize}px ${FONT_STACK}`;
      bodyLines.forEach((line, idx) => {
        ctx.fillText(line, left + 26, boxTop + cardPadTop + lineH - 2 + idx * lineH);
      });

      y += cardH + cardGap;
    }

    // Signatures at bottom of page 2
    const sigs = config.signatories?.length ? config.signatories : [];
    if (sigs.length > 0) {
      const gap = contentW / sigs.length;
      sigs.forEach((s, idx) => {
        const scx = left + gap * idx + gap / 2;
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(scx - 115, sigY);
        ctx.lineTo(scx + 115, sigY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#0F1B33';
        ctx.font = `700 18px ${FONT_STACK}`;
        ctx.fillText(formatRoleSignatureLabel(s.role), scx, sigY + 28);
        ctx.fillStyle = '#1E3A8A';
        ctx.font = `700 19.5px ${FONT_STACK}`;
        ctx.fillText(s.name, scx, sigY + 54);
      });
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `500 15px ${FONT_STACK}`;
    ctx.fillText(`পৃষ্ঠা ২ / ২  ·  ${config.clubName} · সকল সদস্যের জন্য প্রযোজ্য`, W / 2, H - 64);
  }

  return canvas;
}

export async function downloadDynamicJoinFormPdf(config: ClubFormConfig): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with available system Bengali fonts
    }
  }

  const page1Canvas = renderDynamicJoinFormPageCanvas(config, 1);
  const page2Canvas = renderDynamicJoinFormPageCanvas(config, 2);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.addImage(page1Canvas.toDataURL('image/png'), 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  doc.addPage('a4', 'portrait');
  doc.addImage(page2Canvas.toDataURL('image/png'), 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  doc.save('Bondhon_2017_Dynamic_Join_Form.pdf');
}

export async function downloadDynamicJoinFormPng(
  config: ClubFormConfig,
  page: 1 | 2
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue
    }
  }
  const canvas = renderDynamicJoinFormPageCanvas(config, page);
  const dataUrl = canvas.toDataURL('image/png');
  triggerImageDownload(dataUrl, `Bondhon_2017_Join_Form_Page_${page}.png`);
}

export function printDynamicJoinForm(config: ClubFormConfig): void {
  const p1 = renderDynamicJoinFormPageCanvas(config, 1).toDataURL('image/png');
  const p2 = renderDynamicJoinFormPageCanvas(config, 2).toDataURL('image/png');

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    void downloadDynamicJoinFormPdf(config);
    return;
  }

  doc.open();
  doc.write(`<!DOCTYPE html>
<html>
  <head>
    <title>Bondhon 2017 — Member Join Form</title>
    <style>
      @page { size: A4 portrait; margin: 0; }
      body { margin: 0; padding: 0; background: #fff; }
      .page { page-break-after: always; }
      .page:last-child { page-break-after: auto; }
      img { width: 210mm; height: 297mm; object-fit: contain; display: block; }
    </style>
  </head>
  <body>
    <div class="page"><img src="${p1}" alt="Join Form Page 1" /></div>
    <div class="page"><img src="${p2}" alt="Join Form Page 2" /></div>
  </body>
</html>`);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      void downloadDynamicJoinFormPdf(config);
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 350);
}

/**
 * Generates and downloads a crisp 2-page print-ready A4 PDF containing
 * the original scanned images of the Bondhon 2017 New Member Join Form.
 */
export async function downloadJoinFormPdf(): Promise<void> {
  const [page1, page2] = await Promise.all([
    loadImageAsDataUrl(JOIN_FORM_PAGE_1_URL),
    loadImageAsDataUrl(JOIN_FORM_PAGE_2_URL),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 6;
  const maxW = pageWidth - margin * 2;
  const maxH = pageHeight - margin * 2;

  const placeFitted = (img: { dataUrl: string; width: number; height: number }) => {
    const ratio = Math.min(maxW / img.width, maxH / img.height);
    const drawW = img.width * ratio;
    const drawH = img.height * ratio;
    const x = (pageWidth - drawW) / 2;
    const y = (pageHeight - drawH) / 2;
    doc.addImage(img.dataUrl, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');
  };

  placeFitted(page1);
  doc.addPage('a4', 'portrait');
  placeFitted(page2);

  doc.save('Bondhon_2017_Original_Scanned_Join_Form.pdf');
}

export function triggerImageDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

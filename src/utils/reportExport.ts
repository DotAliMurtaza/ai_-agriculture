import { REPORT_LANGUAGES, REPORT_UI_STRINGS } from '../data/reportLocales';
import type { LocalizedReportContent, ReportLanguage } from '../types/agri';

interface PdfPageBuffer {
  jpegBytes: Uint8Array;
  width: number;
  height: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getPdfFontFamily(language: ReportLanguage): string {
  switch (language) {
    case 'ur':
      return '"Noto Nastaliq Urdu", "Noto Naskh Arabic", serif';
    case 'sd':
      return '"Noto Naskh Arabic", sans-serif';
    default:
      return '"Plus Jakarta Sans", system-ui, sans-serif';
  }
}

function getLineHeightMultiplier(language: ReportLanguage): number {
  switch (language) {
    case 'ur':
      return 1.95;
    case 'sd':
      return 1.7;
    default:
      return 1.48;
  }
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      if (ctx.measureText(word).width > maxWidth) {
        // Fallback character split for extra-long tokens
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

function buildPdfFromJpegPages(pages: PdfPageBuffer[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;

  const pushText = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    offset += bytes.length;
  };

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.length;
  };

  // PDF Header + binary marker
  pushText('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const pageWidthPt = 595.28;
  const pageHeightPt = 841.89;

  // Object numbering:
  // 1: Catalog
  // 2: Pages
  // For each page i (0..N-1):
  //   pageObjId = 3 + i * 3
  //   contentObjId = 4 + i * 3
  //   imageObjId = 5 + i * 3
  const totalObjects = 2 + pages.length * 3;
  const offsets: number[] = new Array(totalObjects + 1).fill(0);

  // 1: Catalog
  offsets[1] = offset;
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  const kidsRefs = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  offsets[2] = offset;
  pushText(`2 0 obj\n<< /Type /Pages /Kids [ ${kidsRefs} ] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((page, i) => {
    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imageObjId = 5 + i * 3;

    // Page object
    offsets[pageObjId] = offset;
    pushText(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt.toFixed(2)} ${pageHeightPt.toFixed(2)}] /Resources << /XObject << /Im0 ${imageObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );

    // Content stream drawing full-bleed JPEG page
    const streamCmd = `q ${pageWidthPt.toFixed(2)} 0 0 ${pageHeightPt.toFixed(2)} 0 0 cm /Im0 Do Q\n`;
    const streamBytes = encoder.encode(streamCmd);
    offsets[contentObjId] = offset;
    pushText(`${contentObjId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
    pushBytes(streamBytes);
    pushText('endstream\nendobj\n');

    // Image XObject
    offsets[imageObjId] = offset;
    pushText(
      `${imageObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushText('\nendstream\nendobj\n');
  });

  // Cross-reference table
  const xrefStart = offset;
  pushText(`xref\n0 ${totalObjects + 1}\n`);
  pushText('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id++) {
    const padded = String(offsets[id]).padStart(10, '0');
    pushText(`${padded} 00000 n \n`);
  }

  pushText(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  const blobParts: BlobPart[] = chunks.map((chunk) => {
    const copy = new Uint8Array(chunk.byteLength);
    copy.set(chunk);
    return copy.buffer;
  });
  return new Blob(blobParts, { type: 'application/pdf' });
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function exportLocalizedReportPdf(params: {
  report: LocalizedReportContent;
  language: ReportLanguage;
  previewImageUrl?: string;
  fieldNotes?: string;
}): Promise<void> {
  const { report, language, previewImageUrl, fieldNotes } = params;

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts if font loading throws
    }
  }

  const langMeta = REPORT_LANGUAGES.find((l) => l.code === language) ?? REPORT_LANGUAGES[0];
  const ui = REPORT_UI_STRINGS[language];
  const isRtl = langMeta.dir === 'rtl';
  const fontFamily = getPdfFontFamily(language);
  const lineMult = getLineHeightMultiplier(language);

  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN_X = 76;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const BOTTOM_LIMIT = PAGE_H - 96;

  const canvases: HTMLCanvasElement[] = [];

  const createPageCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize canvas for PDF rendering.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    canvases.push(canvas);
    return ctx;
  };

  let ctx = createPageCanvas();
  let y = 0;

  // Draw top banner on page 1
  ctx.fillStyle = '#064E3B';
  ctx.fillRect(0, 0, PAGE_W, 148);

  ctx.fillStyle = '#34D399';
  ctx.fillRect(0, 144, PAGE_W, 4);

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#A7F3D0';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('VERDANTAI · AI SMART AGRICULTURE SYSTEM', MARGIN_X, 52);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Plant Diagnostic Report', MARGIN_X, 98);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#D1FAE5';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${langMeta.label} (${langMeta.nativeLabel})`, PAGE_W - MARGIN_X, 62);
  ctx.fillText(new Date().toLocaleDateString(), PAGE_W - MARGIN_X, 96);

  y = 186;

  // Plant Identity Card + Photo
  const plantImg = previewImageUrl ? await loadImageElement(previewImageUrl) : null;
  const imgSize = plantImg ? 180 : 0;
  const textBoxW = plantImg ? CONTENT_W - imgSize - 32 : CONTENT_W;
  const textAnchorX = isRtl
    ? plantImg
      ? PAGE_W - MARGIN_X - imgSize - 28
      : PAGE_W - MARGIN_X
    : plantImg
      ? MARGIN_X + imgSize + 28
      : MARGIN_X;

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.font = `400 22px ${fontFamily}`;
  const summaryLines = wrapTextLines(ctx, report.summary, textBoxW - 36);
  const idCardHeight = Math.max(
    plantImg ? imgSize + 40 : 180,
    145 + summaryLines.length * Math.round(22 * lineMult)
  );

  // Card background
  ctx.fillStyle = '#F0FDF4';
  ctx.strokeStyle = '#BBF7D0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(MARGIN_X, y, CONTENT_W, idCardHeight, 16);
  ctx.fill();
  ctx.stroke();

  if (plantImg) {
    const imgX = isRtl ? PAGE_W - MARGIN_X - imgSize - 20 : MARGIN_X + 20;
    const imgY = y + 20;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(imgX, imgY, imgSize, imgSize, 12);
    ctx.clip();
    ctx.drawImage(plantImg, imgX, imgY, imgSize, imgSize);
    ctx.restore();
  }

  let cardY = y + 48;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.fillStyle = '#047857';
  ctx.font = `700 19px ${fontFamily}`;
  ctx.fillText(ui.plantIdentification, textAnchorX, cardY);

  cardY += Math.round(38 * (isRtl ? 1.1 : 1));
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 30px ${fontFamily}`;
  ctx.fillText(report.plantName, textAnchorX, cardY, textBoxW - 36);

  cardY += 32;
  ctx.direction = 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.fillStyle = '#065F46';
  ctx.font = 'italic 500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(report.species, textAnchorX, cardY, textBoxW - 36);

  cardY += 34;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `400 22px ${fontFamily}`;
  const summaryStep = Math.round(22 * lineMult);
  for (const line of summaryLines) {
    ctx.fillText(line, textAnchorX, cardY);
    cardY += summaryStep;
  }

  y += idCardHeight + 24;

  // Health Status Banner
  const ensurePageSpace = (neededHeight: number) => {
    if (y + neededHeight > BOTTOM_LIMIT) {
      ctx = createPageCanvas();
      y = 76;
    }
  };

  const statusText = `${ui.healthStatus}: ${report.healthStatusLabel}   ·   ${ui.severityLabel}: ${report.diseaseSeverityLabel}   ·   ${ui.confidenceLabel}: ${report.diagnosisConfidenceLabel}`;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.font = `700 22px ${fontFamily}`;
  const statusLines = wrapTextLines(ctx, statusText, CONTENT_W - 48);
  const statusStep = Math.round(22 * lineMult);
  const statusBoxHeight = Math.max(74, 34 + statusLines.length * statusStep);

  ensurePageSpace(statusBoxHeight + 24);
  ctx.fillStyle = '#ECFDF5';
  ctx.strokeStyle = '#6EE7B7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(MARGIN_X, y, CONTENT_W, statusBoxHeight, 14);
  ctx.fill();
  ctx.stroke();

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.fillStyle = '#064E3B';
  ctx.font = `700 22px ${fontFamily}`;
  let statusLineY = y + 42;
  for (const sLine of statusLines) {
    ctx.fillText(sLine, isRtl ? PAGE_W - MARGIN_X - 24 : MARGIN_X + 24, statusLineY);
    statusLineY += statusStep;
  }
  y += statusBoxHeight + 24;

  // Helper for rendering a structured report section
  const renderSection = (title: string, items: string[], accent = '#047857') => {
    const cleanItems = items.filter((item) => item && item.trim().length > 0);
    if (cleanItems.length === 0) return;

    const bodyFontSize = 22;
    const bodyStep = Math.round(bodyFontSize * lineMult);
    ctx.font = `400 ${bodyFontSize}px ${fontFamily}`;

    const wrappedBlocks = cleanItems.map((item) =>
      wrapTextLines(ctx, cleanItems.length > 1 ? `• ${item}` : item, CONTENT_W - 52)
    );
    const totalLines = wrappedBlocks.reduce((acc, b) => acc + b.length, 0);
    const boxHeight = 68 + totalLines * bodyStep + (cleanItems.length - 1) * 8 + 16;

    ensurePageSpace(Math.min(boxHeight, 360));

    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;

    // If a single section fits on current page, draw card; otherwise split cleanly
    if (y + boxHeight <= BOTTOM_LIMIT) {
      ctx.beginPath();
      ctx.roundRect(MARGIN_X, y, CONTENT_W, boxHeight, 14);
      ctx.fill();
      ctx.stroke();

      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = isRtl ? 'right' : 'left';
      const anchor = isRtl ? PAGE_W - MARGIN_X - 26 : MARGIN_X + 26;

      ctx.fillStyle = accent;
      ctx.font = `700 23px ${fontFamily}`;
      ctx.fillText(title, anchor, y + 42);

      let lineY = y + 82;
      ctx.fillStyle = '#1E293B';
      ctx.font = `400 ${bodyFontSize}px ${fontFamily}`;
      for (const block of wrappedBlocks) {
        for (const line of block) {
          ctx.fillText(line, anchor, lineY);
          lineY += bodyStep;
        }
        lineY += 8;
      }

      y += boxHeight + 20;
    } else {
      // Multi-page fallback for very long sections
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = isRtl ? 'right' : 'left';
      let anchor = isRtl ? PAGE_W - MARGIN_X - 10 : MARGIN_X + 10;
      ctx.fillStyle = accent;
      ctx.font = `700 23px ${fontFamily}`;
      ctx.fillText(title, anchor, y + 36);
      y += 72;

      ctx.fillStyle = '#1E293B';
      ctx.font = `400 ${bodyFontSize}px ${fontFamily}`;
      for (const block of wrappedBlocks) {
        for (const line of block) {
          ensurePageSpace(bodyStep + 20);
          ctx.direction = isRtl ? 'rtl' : 'ltr';
          ctx.textAlign = isRtl ? 'right' : 'left';
          ctx.fillStyle = '#1E293B';
          ctx.font = `400 ${bodyFontSize}px ${fontFamily}`;
          anchor = isRtl ? PAGE_W - MARGIN_X - 10 : MARGIN_X + 10;
          ctx.fillText(line, anchor, y);
          y += bodyStep;
        }
        y += 8;
      }
      y += 16;
    }
  };

  // Disease Detection + Possible Causes
  const diseaseItems: string[] = [report.diseaseIdentification, ...report.possibleDiseases];
  renderSection(ui.diseaseDetection, diseaseItems, '#B45309');

  renderSection(
    ui.possibleCauses,
    report.possibleCauses.length ? report.possibleCauses : [ui.noCausesNote],
    '#047857'
  );

  const symptomItems = [...(report.visibleSymptoms.length ? report.visibleSymptoms : [ui.noSymptomsNote])];
  if (report.translatedNotes || fieldNotes?.trim()) {
    symptomItems.push(
      `${ui.fieldObservationsLabel}: ${report.translatedNotes || fieldNotes?.trim()}`
    );
  }
  renderSection(ui.visibleSymptoms, symptomItems, '#047857');

  renderSection(ui.treatmentTitle, report.recommendedTreatment, '#047857');
  renderSection(ui.preventionTitle, report.preventionMethods, '#047857');
  renderSection(ui.wateringGuide, [report.wateringRecommendations], '#0369A1');
  renderSection(ui.fertilizerGuide, [report.fertilizerRecommendations], '#047857');

  if (report.additionalCare) {
    renderSection(ui.additionalCare, [report.additionalCare], '#065F46');
  }

  // Stamp page numbers at bottom
  const totalPages = canvases.length;
  const pageBuffers: PdfPageBuffer[] = canvases.map((canvas, idx) => {
    const c = canvas.getContext('2d');
    if (c) {
      c.direction = 'ltr';
      c.fillStyle = '#64748B';
      c.font = '500 17px "Plus Jakarta Sans", sans-serif';
      c.textAlign = 'left';
      c.fillText('VerdantAI · AI Smart Agriculture Diagnostic Report', MARGIN_X, PAGE_H - 42);
      c.textAlign = 'right';
      c.fillText(`Page ${idx + 1} of ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 42);
    }
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.9);
    return {
      jpegBytes: dataUrlToBytes(jpegUrl),
      width: PAGE_W,
      height: PAGE_H,
    };
  });

  const pdfBlob = buildPdfFromJpegPages(pageBuffers);
  const url = URL.createObjectURL(pdfBlob);
  const safeSlug =
    report.species
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'plant';
  const a = document.createElement('a');
  a.href = url;
  a.download = `verdantai-${safeSlug}-report-${language}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

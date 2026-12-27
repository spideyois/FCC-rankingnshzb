import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  PdfExtractionMethod,
  PdfStatType,
  Player,
} from '../types/players';
import {
  ParsedTableResult,
  parseKeyValueScorecardText,
  parsePositionedTokensToStats,
  PositionedToken,
} from './pdfTableParser';

// Configure bundled Mozilla PDF.js worker for Vite SPA builds
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionOutput extends ParsedTableResult {
  extractionMethod: PdfExtractionMethod;
  pageCount: number;
  rawTextPreview: string;
}

/** Converts an ArrayBuffer to base64 safely (for small PDFs <= 350KB). */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/** Converts base64 back to Uint8Array for one-click reprocessing. */
export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Extracts text tokens with top-down coordinates from every PDF page. */
async function extractTextTokensFromPdf(
  pdfDoc: pdfjsLib.PDFDocumentProxy
): Promise<{ tokens: PositionedToken[]; textLength: number; rawText: string }> {
  const tokens: PositionedToken[] = [];
  const lines: string[] = [];
  let textLength = 0;

  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const text = (item.str || '').trim();
      if (!text) continue;
      textLength += text.length;
      lines.push(text);

      // Transform [a, b, c, d, tx, ty] in PDF bottom-up coords -> top-down viewport coords
      const tx = item.transform[4];
      const ty = item.transform[5];
      const w = item.width > 0 ? item.width : Math.max(4, text.length * 4.5);
      const h = item.height > 0 ? item.height : Math.abs(item.transform[3]) || 10;
      const topY = viewport.height - ty;

      tokens.push({
        text,
        x: tx,
        endX: tx + w,
        y: topY,
        height: h,
        page: p,
      });
    }
  }

  return {
    tokens,
    textLength,
    rawText: lines.join(' ').slice(0, 1200),
  };
}

/** Renders each PDF page to canvas and runs Tesseract.js OCR with word bounding boxes. */
async function extractOcrTokensFromPdf(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  onProgress?: (status: string, percent: number) => void
): Promise<{ tokens: PositionedToken[]; rawText: string }> {
  onProgress?.('Loading OCR engine for scanned PDF…', 25);
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');

  const tokens: PositionedToken[] = [];
  const textParts: string[] = [];

  try {
    for (let p = 1; p <= pdfDoc.numPages; p++) {
      const basePct = 30 + Math.round(((p - 1) / pdfDoc.numPages) * 60);
      onProgress?.(`Running OCR on page ${p} of ${pdfDoc.numPages}…`, basePct);

      const page = await pdfDoc.getPage(p);
      const viewport = page.getViewport({ scale: 2.2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      const ocrResult = await worker.recognize(canvas, {}, { blocks: true });
      const pageText = ocrResult.data.text || '';
      textParts.push(pageText);

      // Extract word-level bounding boxes from Tesseract v7 blocks -> paragraphs -> lines -> words
      const blocks = ocrResult.data.blocks ?? [];
      for (const block of blocks) {
        for (const para of block.paragraphs ?? []) {
          for (const line of para.lines ?? []) {
            for (const word of line.words ?? []) {
              const t = (word.text || '').trim();
              if (!t) continue;
              const { x0, y0, x1, y1 } = word.bbox;
              tokens.push({
                text: t,
                x: x0,
                endX: x1,
                y: y0,
                height: Math.max(6, y1 - y0),
                page: p,
              });
            }
          }
        }
      }
    }
  } finally {
    await worker.terminate();
  }

  return {
    tokens,
    rawText: textParts.join('\n').slice(0, 1200),
  };
}

/** Converts a Blob/File/dataUrl image into a compressed JPEG data URL safe for offline preview & OCR reprocessing. */
export async function createCompressedImageDataUrl(
  input: Blob | string,
  maxDim = 1100,
  quality = 0.72
): Promise<string> {
  const src =
    typeof input === 'string'
      ? input
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image file.'));
          reader.readAsDataURL(input);
        });

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let width = img.naturalWidth || 800;
      let height = img.naturalHeight || 800;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(src);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Could not decode uploaded scorecard image.'));
    img.src = src;
  });
}

/**
 * Extracts batting or bowling statistics directly from a scorecard image/photo via Tesseract.js OCR.
 * Tries horizontal table extraction first, then falls back to vertical key-value card extraction for single-player photos.
 */
export async function extractStatsFromImageSource(
  input: Blob | string,
  statType: PdfStatType,
  registeredPlayers: Player[],
  teamId: string,
  options?: {
    targetPlayer?: Player;
    onProgress?: (status: string, percent: number) => void;
  }
): Promise<PdfExtractionOutput> {
  const onProgress = options?.onProgress;
  onProgress?.('Preparing scorecard image for OCR…', 12);

  const src =
    typeof input === 'string'
      ? input
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image file.'));
          reader.readAsDataURL(input);
        });

  const canvas = await new Promise<HTMLCanvasElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || 800;
      const natH = img.naturalHeight || 800;
      // Upscale low-res screenshots slightly (up to 1800px) so Tesseract reads digits sharply
      const targetScale = natW < 900 ? Math.min(2.2, 1600 / natW) : Math.min(1.0, 2000 / Math.max(natW, natH));
      const width = Math.max(1, Math.round(natW * targetScale));
      const height = Math.max(1, Math.round(natH * targetScale));
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      const ctx = c.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable.'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(c);
    };
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });

  onProgress?.('Loading OCR engine for scorecard photo…', 28);
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');

  const tokens: PositionedToken[] = [];
  let rawText = '';

  try {
    onProgress?.('Reading scorecard text and numbers…', 55);
    const ocrResult = await worker.recognize(canvas, {}, { blocks: true });
    rawText = (ocrResult.data.text || '').trim();

    const blocks = ocrResult.data.blocks ?? [];
    for (const block of blocks) {
      for (const para of block.paragraphs ?? []) {
        for (const line of para.lines ?? []) {
          for (const word of line.words ?? []) {
            const t = (word.text || '').trim();
            if (!t) continue;
            const { x0, y0, x1, y1 } = word.bbox;
            tokens.push({
              text: t,
              x: x0,
              endX: x1,
              y: y0,
              height: Math.max(6, y1 - y0),
              page: 1,
            });
          }
        }
      }
    }
  } finally {
    await worker.terminate();
  }

  onProgress?.('Mapping scorecard columns and values…', 85);
  let parsed = parsePositionedTokensToStats(tokens, statType, registeredPlayers, teamId);
  const tableRowCount =
    statType === 'batting' ? parsed.battingRows.length : parsed.bowlingRows.length;

  if ((!parsed.headerFound || tableRowCount === 0) && options?.targetPlayer && rawText) {
    const kv = parseKeyValueScorecardText(
      rawText,
      statType,
      options.targetPlayer.name,
      options.targetPlayer.id,
      teamId
    );
    const kvCount = statType === 'batting' ? kv.battingRows.length : kv.bowlingRows.length;
    if (kv.headerFound && kvCount > 0) {
      parsed = kv;
    }
  }

  const finalCount =
    statType === 'batting' ? parsed.battingRows.length : parsed.bowlingRows.length;
  onProgress?.(
    finalCount > 0
      ? `OCR read ${finalCount} record${finalCount > 1 ? 's' : ''} — please verify before saving.`
      : 'OCR completed — review text and fill missing stats manually.',
    100
  );

  return {
    ...parsed,
    warnings: [
      'Extracted from image/photo using OCR — verify every number and the player identity before confirming.',
      ...parsed.warnings,
    ],
    extractionMethod: 'ocr',
    pageCount: 1,
    rawTextPreview: rawText.slice(0, 1200),
  };
}

/**
 * Full PDF-to-Table extraction pipeline:
 * 1. Tries exact PDF.js text/coordinate table extraction first (fast, exact numbers).
 * 2. Automatically falls back to Tesseract.js OCR if the PDF is scanned/image-based or unreadable.
 * 3. Optional key-value card fallback when extracting for a single individual player profile.
 */
export async function extractStatsFromPdfBytes(
  bytes: Uint8Array,
  pdfType: PdfStatType,
  registeredPlayers: Player[],
  teamId: string,
  options?: {
    forceOcr?: boolean;
    targetPlayer?: Player;
    onProgress?: (status: string, percent: number) => void;
  }
): Promise<PdfExtractionOutput> {
  const onProgress = options?.onProgress;
  onProgress?.('Opening PDF document…', 10);

  // Clone bytes because PDF.js may transfer/detach the underlying buffer to its worker
  const pdfCopy = new Uint8Array(bytes.byteLength);
  pdfCopy.set(bytes);

  const loadingTask = pdfjsLib.getDocument({ data: pdfCopy });
  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;

  let textResult: ParsedTableResult | null = null;
  let rawTextPreview = '';
  let textLength = 0;

  if (!options?.forceOcr) {
    onProgress?.(`Reading PDF text layer (${pageCount} page${pageCount > 1 ? 's' : ''})…`, 22);
    const extracted = await extractTextTokensFromPdf(pdfDoc);
    textLength = extracted.textLength;
    rawTextPreview = extracted.rawText;

    if (textLength >= 15) {
      textResult = parsePositionedTokensToStats(
        extracted.tokens,
        pdfType,
        registeredPlayers,
        teamId
      );
      const count =
        pdfType === 'batting' ? textResult.battingRows.length : textResult.bowlingRows.length;
      if (textResult.headerFound && count > 0) {
        onProgress?.(`Extracted ${count} player row${count > 1 ? 's' : ''} cleanly.`, 100);
        return {
          ...textResult,
          extractionMethod: 'pdf_text',
          pageCount,
          rawTextPreview,
        };
      }
    }
  }

  // Fallback to OCR for scanned/image-based PDFs (or when forced by Admin)
  const ocrExtracted = await extractOcrTokensFromPdf(pdfDoc, onProgress);
  const ocrResult = parsePositionedTokensToStats(
    ocrExtracted.tokens,
    pdfType,
    registeredPlayers,
    teamId
  );

  const ocrCount =
    pdfType === 'batting' ? ocrResult.battingRows.length : ocrResult.bowlingRows.length;
  const textCount = textResult
    ? pdfType === 'batting'
      ? textResult.battingRows.length
      : textResult.bowlingRows.length
    : 0;

  // Pick whichever method yielded more valid structured rows
  if (ocrCount >= textCount && ocrCount > 0) {
    onProgress?.(
      `OCR extracted ${ocrCount} player row${ocrCount > 1 ? 's' : ''}. Please verify numbers.`,
      100
    );
    return {
      ...ocrResult,
      warnings: [
        ...(options?.forceOcr
          ? ['OCR mode was run manually — double-check every extracted number before saving.']
          : textLength < 15
            ? ['Scanned/image-based PDF detected — extracted via OCR. Double-check every number before saving.']
            : ['Text layer did not yield a complete table — used OCR fallback. Double-check every number before saving.']),
        ...ocrResult.warnings,
      ],
      extractionMethod: textLength >= 15 && !options?.forceOcr ? 'mixed' : 'ocr',
      pageCount,
      rawTextPreview: ocrExtracted.rawText || rawTextPreview,
    };
  }

  if (textCount > 0 && textResult) {
    return {
      ...textResult,
      extractionMethod: 'pdf_text',
      pageCount,
      rawTextPreview,
    };
  }

  // Last resort for single-player vertical/card PDF layouts
  const combinedText = (ocrExtracted.rawText || rawTextPreview || '').trim();
  if (options?.targetPlayer && combinedText) {
    const kv = parseKeyValueScorecardText(
      combinedText,
      pdfType,
      options.targetPlayer.name,
      options.targetPlayer.id,
      teamId
    );
    const kvCount = pdfType === 'batting' ? kv.battingRows.length : kv.bowlingRows.length;
    if (kv.headerFound && kvCount > 0) {
      onProgress?.('Extracted stats from single-player scorecard layout.', 100);
      return {
        ...kv,
        warnings: [
          'Read from single-player card layout — please verify every number and identity before saving.',
          ...kv.warnings,
        ],
        extractionMethod: textLength >= 15 && !options?.forceOcr ? 'mixed' : 'ocr',
        pageCount,
        rawTextPreview: combinedText.slice(0, 1200),
      };
    }
  }

  onProgress?.('Finished reading PDF — please review warnings below.', 100);
  return {
    ...ocrResult,
    warnings: [
      ...(options?.forceOcr
        ? ['OCR mode was run manually — double-check every extracted number before saving.']
        : textLength < 15
          ? ['Scanned/image-based PDF detected — extracted via OCR. Double-check every number before saving.']
          : ['Text layer did not yield a complete table — used OCR fallback. Double-check every number before saving.']),
      ...ocrResult.warnings,
    ],
    extractionMethod: textLength >= 15 && !options?.forceOcr ? 'mixed' : 'ocr',
    pageCount,
    rawTextPreview: combinedText.slice(0, 1200),
  };
}

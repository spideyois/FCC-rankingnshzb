import { getBestContrastTextColor, hexToRgba } from '../storage/themePrefs';

export type PosterLimit = 'all' | 5 | 10 | 15 | 20;

export interface PosterColumn {
  key: string;
  label: string;
  align: 'left' | 'center' | 'right';
  /** Relative column width fraction (sum normalized automatically) */
  width: number;
  highlight?: boolean;
}

export interface PosterRow {
  rank: number | null;
  isTied?: boolean;
  moveDelta?: number | null;
  name: string;
  subtitle?: string;
  colorHex: string;
  logoUrl?: string;
  shortCode?: string;
  values: Record<string, string>;
}

export interface PosterConfig {
  heading: string;
  subtitle: string;
  categoryTag?: string;
  isTeamColorMode: boolean;
  isRedVariant: boolean;
  columns: PosterColumn[];
  rows: PosterRow[];
  limit: PosterLimit;
  footerLeft?: string;
  footerRight?: string;
}

interface FramePreset {
  width: number;
  targetHeight: number | null; // null = auto-calculated strictly from row count
  headerH: number;
  tableHeadH: number;
  rowHRank1: number;
  rowH: number;
  footerH: number;
  rankFont: number;
  rank1Font: number;
  nameFont: number;
  name1Font: number;
  subFont: number;
  statFont: number;
  ratingFont: number;
  rating1Font: number;
  moveFont: number;
  logoSize: number;
  logo1Size: number;
  titleFont: number;
  subtitleFont: number;
  headLabelFont: number;
}

/**
 * Distinct frame dimensions & readable mobile-first typography per download option.
 * Never shrinks the entire table into one fixed box.
 */
function getFramePreset(limit: PosterLimit, isWide: boolean): FramePreset {
  if (limit === 5) {
    // Top 5: EXACT 4:3 Instagram feed-style poster
    const width = isWide ? 1200 : 1080;
    const targetHeight = Math.round((width * 3) / 4); // 900 or 810 (exact 4:3)
    return {
      width,
      targetHeight,
      headerH: isWide ? 168 : 158,
      tableHeadH: 48,
      rowHRank1: isWide ? 104 : 96,
      rowH: isWide ? 90 : 80,
      footerH: 56,
      rankFont: 22,
      rank1Font: 26,
      nameFont: 20,
      name1Font: 23,
      subFont: 13.5,
      statFont: 17.5,
      ratingFont: 21,
      rating1Font: 25,
      moveFont: 14,
      logoSize: 44,
      logo1Size: 50,
      titleFont: 30,
      subtitleFont: 15.5,
      headLabelFont: 13,
    };
  }

  if (limit === 10) {
    // Top 10: Spacious taller poster
    const width = isWide ? 1220 : 1080;
    return {
      width,
      targetHeight: isWide ? 1320 : 1260,
      headerH: 172,
      tableHeadH: 50,
      rowHRank1: 94,
      rowH: 78,
      footerH: 58,
      rankFont: 21,
      rank1Font: 25,
      nameFont: 19.5,
      name1Font: 22.5,
      subFont: 13,
      statFont: 17,
      ratingFont: 20.5,
      rating1Font: 24,
      moveFont: 13.5,
      logoSize: 42,
      logo1Size: 48,
      titleFont: 31,
      subtitleFont: 15.5,
      headLabelFont: 13,
    };
  }

  if (limit === 15) {
    // Top 15: Taller portrait frame
    const width = isWide ? 1240 : 1080;
    return {
      width,
      targetHeight: isWide ? 1740 : 1680,
      headerH: 178,
      tableHeadH: 50,
      rowHRank1: 90,
      rowH: 74,
      footerH: 58,
      rankFont: 20.5,
      rank1Font: 24,
      nameFont: 19,
      name1Font: 22,
      subFont: 12.5,
      statFont: 16.5,
      ratingFont: 20,
      rating1Font: 23.5,
      moveFont: 13,
      logoSize: 40,
      logo1Size: 46,
      titleFont: 32,
      subtitleFont: 15.5,
      headLabelFont: 13,
    };
  }

  if (limit === 20) {
    // Top 20: Extra-tall portrait frame accommodating all 20 entries clearly
    const width = isWide ? 1260 : 1080;
    return {
      width,
      targetHeight: isWide ? 2200 : 2120,
      headerH: 184,
      tableHeadH: 52,
      rowHRank1: 90,
      rowH: 74,
      footerH: 60,
      rankFont: 20.5,
      rank1Font: 24,
      nameFont: 19,
      name1Font: 22,
      subFont: 12.5,
      statFont: 16.5,
      ratingFont: 20,
      rating1Font: 23.5,
      moveFont: 13,
      logoSize: 40,
      logo1Size: 46,
      titleFont: 32,
      subtitleFont: 16,
      headLabelFont: 13,
    };
  }

  // Full List: Auto-calculated height with generous readable spacing regardless of list length
  const width = isWide ? 1260 : 1080;
  return {
    width,
    targetHeight: null,
    headerH: 184,
    tableHeadH: 52,
    rowHRank1: 90,
    rowH: 74,
    footerH: 60,
    rankFont: 20.5,
    rank1Font: 24,
    nameFont: 19,
    name1Font: 22,
    subFont: 12.5,
    statFont: 16.5,
    ratingFont: 20,
    rating1Font: 23.5,
    moveFont: 13,
    logoSize: 40,
    logo1Size: 46,
    titleFont: 32,
    subtitleFont: 16,
    headLabelFont: 13,
  };
}

export function getLimitBadgeLabel(limit: PosterLimit): string {
  if (limit === 5) return 'TOP 5 • 4:3';
  if (limit === 10) return 'TOP 10';
  if (limit === 15) return 'TOP 15';
  if (limit === 20) return 'TOP 20';
  return 'FULL LIST';
}

export function getPosterFrameHint(limit: PosterLimit): string {
  if (limit === 5) return '4:3 Feed';
  if (limit === 10) return 'Tall';
  if (limit === 15) return 'Taller';
  if (limit === 20) return 'Extra Tall';
  return 'Auto Height';
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function buildPosterFilename(config: PosterConfig): string {
  const head = slugify(config.heading);
  const sub = slugify(config.subtitle);
  const lim = config.limit === 'all' ? 'full-list' : `top-${config.limit}`;
  return `${head}-${sub}-${lim}.png`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/** Splits a long name cleanly into up to 2 readable lines before ever truncating. */
function wrapNameLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (ctx.measureText(text).width <= maxWidth) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [truncateText(ctx, text, maxWidth)];

  let line1 = '';
  let i = 0;
  while (i < words.length) {
    const candidate = line1 ? `${line1} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth || !line1) {
      line1 = candidate;
      i++;
    } else {
      break;
    }
  }
  const rest = words.slice(i).join(' ');
  if (!rest) return [truncateText(ctx, line1, maxWidth)];
  return [truncateText(ctx, line1, maxWidth), truncateText(ctx, rest, maxWidth)];
}

/** Loads an image with CORS enabled safely; returns null if unavailable or blocked. */
function loadImageSafe(url: string, timeoutMs = 2600): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!url || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    let settled = false;
    const finish = (img: HTMLImageElement | null) => {
      if (!settled) {
        settled = true;
        resolve(img);
      }
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    const img = new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      window.clearTimeout(timer);
      finish(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    img.src = url;
  });
}

function drawCrestOrBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  colorHex: string,
  shortCode: string | undefined,
  img: HTMLImageElement | null,
  isTeamColorMode: boolean
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, 9);
  ctx.clip();

  if (img) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x, y, size, size);
    // Preserve exact aspect ratio (contain — never stretch logos)
    const scale = Math.min(size / img.width, size / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + size, y + size);
    grad.addColorStop(0, colorHex);
    grad.addColorStop(1, hexToRgba(colorHex, 0.58));
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, size);

    const contrast = getBestContrastTextColor(colorHex, 0.85, '#071126');
    ctx.fillStyle = contrast;
    ctx.font = `800 ${Math.round(size * 0.34)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = (shortCode || '?').slice(0, 3).toUpperCase();
    ctx.fillText(label, x + size / 2, y + size / 2 + 0.5);
  }
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, 9);
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = isTeamColorMode ? hexToRgba(colorHex, 0.92) : 'rgba(212, 175, 55, 0.55)';
  ctx.stroke();
  ctx.restore();
}

/**
 * Generates an adaptive-frame, ultra-sharp high-resolution (2× DPR) official FCC Ranking PNG.
 * - Top 5: Exact 4:3 Instagram feed frame.
 * - Top 10 / 15 / 20: Progressively taller frames with generous readable typography.
 * - Full List: Automatically calculates exact height from row count without shrinking or cropping.
 * Pure client-side HTML5 Canvas 2D — zero white glow effects.
 */
export async function generateRankingPosterDataUrl(config: PosterConfig): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if fonts timeout
    }
  }

  const slicedRows =
    config.limit === 'all' ? config.rows : config.rows.slice(0, config.limit);

  // Preload all team logos safely (falls back gracefully to crisp colored crest badge on CORS failure)
  const logoMap = new Map<string, HTMLImageElement | null>();
  const uniqueLogos = Array.from(
    new Set(slicedRows.map((r) => r.logoUrl).filter((u): u is string => Boolean(u)))
  );
  await Promise.all(
    uniqueLogos.map(async (url) => {
      logoMap.set(url, await loadImageSafe(url));
    })
  );

  const DPR = 2;
  const isWide = config.columns.length >= 6;
  const p = getFramePreset(config.limit, isWide);

  const W = p.width;
  const PAD_X = config.limit === 5 ? 34 : 38;
  const OUTER_Y = config.limit === 5 ? 26 : 32;
  const CARD_X = PAD_X;
  const CARD_W = W - PAD_X * 2;
  const EMPTY_H = slicedRows.length === 0 ? 180 : 0;

  // Calculate base rows height & harmonize with target frame height for Top 5 / 10 / 15 / 20
  let rowH1 = p.rowHRank1;
  let rowH = p.rowH;
  const minCardContentH = p.headerH + p.tableHeadH + p.footerH + EMPTY_H;

  let naturalRowsH = slicedRows.reduce(
    (sum, r, i) => sum + (r.rank === 1 || (i === 0 && r.rank === null) ? rowH1 : rowH),
    0
  );

  let H: number;
  let CARD_H: number;

  if (p.targetHeight !== null && slicedRows.length > 0) {
    const availForRows = p.targetHeight - OUTER_Y * 2 - minCardContentH;
    // Scale row heights smoothly to fit the exact target frame while keeping readable bounds
    if (naturalRowsH > availForRows) {
      // Never shrink excessively — expand frame only if absolutely required (e.g. giant edge case)
      const minAcceptable = Math.min(1, availForRows / naturalRowsH);
      if (minAcceptable >= 0.84) {
        rowH1 = Math.floor(rowH1 * minAcceptable);
        rowH = Math.floor(rowH * minAcceptable);
        naturalRowsH = slicedRows.reduce(
          (sum, r, i) => sum + (r.rank === 1 || (i === 0 && r.rank === null) ? rowH1 : rowH),
          0
        );
        CARD_H = p.targetHeight - OUTER_Y * 2;
        H = p.targetHeight;
      } else {
        CARD_H = minCardContentH + naturalRowsH;
        H = OUTER_Y * 2 + CARD_H;
      }
    } else {
      // Fewer rows than full preset capacity: gently expand rows (capped for aesthetics) inside exact frame
      const idealScale = Math.min(1.22, availForRows / Math.max(1, naturalRowsH));
      rowH1 = Math.floor(rowH1 * idealScale);
      rowH = Math.floor(rowH * idealScale);
      naturalRowsH = slicedRows.reduce(
        (sum, r, i) => sum + (r.rank === 1 || (i === 0 && r.rank === null) ? rowH1 : rowH),
        0
      );
      CARD_H = p.targetHeight - OUTER_Y * 2;
      H = p.targetHeight;
    }
  } else {
    CARD_H = minCardContentH + naturalRowsH;
    H = OUTER_Y * 2 + CARD_H;
  }

  // Extra vertical space (if fewer rows than Top N frame) goes cleanly below last row before footer
  const extraSpace = Math.max(0, CARD_H - (minCardContentH + naturalRowsH));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.scale(DPR, DPR);

  const isRed = config.isRedVariant;
  const bgMain = isRed ? '#12070A' : '#050B18';
  const surfaceBg = isRed ? '#180B0E' : '#071126';
  const headerTop = isRed ? '#2B1117' : '#0E224C';
  const headerBot = isRed ? '#180B0E' : '#08142E';
  const theadBg = isRed ? '#210D12' : '#0D214A';
  const borderColor = isRed ? '#5C1D28' : '#1E40AF';
  const accentGold = '#D4AF37';
  const accentGoldBright = '#F5D76E';
  const accentBlue = '#3B82F6';
  const accentRed = '#DC2646';
  const primaryAccent = isRed ? accentRed : accentBlue;

  // 1. Outer poster background with rich pure-color ambient glow (zero white)
  ctx.fillStyle = bgMain;
  ctx.fillRect(0, 0, W, H);

  const ambient = ctx.createRadialGradient(W * 0.5, 0, 50, W * 0.5, 0, W * 0.78);
  ambient.addColorStop(0, isRed ? 'rgba(185, 28, 60, 0.25)' : 'rgba(37, 99, 235, 0.28)');
  ambient.addColorStop(0.55, 'rgba(212, 175, 55, 0.06)');
  ambient.addColorStop(1, 'transparent');
  ctx.fillStyle = ambient;
  ctx.fillRect(0, 0, W, Math.min(H, 680));

  // 2. Main Poster Card Frame
  const cardY = OUTER_Y;
  ctx.save();
  drawRoundedRect(ctx, CARD_X, cardY, CARD_W, CARD_H, 18);
  ctx.fillStyle = surfaceBg;
  ctx.fill();
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = config.isTeamColorMode ? 'rgba(212, 175, 55, 0.48)' : borderColor;
  ctx.stroke();
  ctx.clip();

  // 3. Header Banner
  const hGrad = ctx.createLinearGradient(0, cardY, 0, cardY + p.headerH);
  hGrad.addColorStop(0, headerTop);
  hGrad.addColorStop(1, headerBot);
  ctx.fillStyle = hGrad;
  ctx.fillRect(CARD_X, cardY, CARD_W, p.headerH);

  // Subtle top golden hairline
  const goldLine = ctx.createLinearGradient(CARD_X + 48, 0, CARD_X + CARD_W - 48, 0);
  goldLine.addColorStop(0, 'transparent');
  goldLine.addColorStop(0.5, 'rgba(245, 215, 110, 0.9)');
  goldLine.addColorStop(1, 'transparent');
  ctx.fillStyle = goldLine;
  ctx.fillRect(CARD_X + 48, cardY, CARD_W - 96, 2.5);

  // FCC Branding Line (top-left)
  ctx.fillStyle = accentGoldBright;
  ctx.font = '800 13.5px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRIENDS CRICKET COUNCIL  •  FCC RANKINGS', CARD_X + 34, cardY + 32);

  // Frame / Limit badge (top-right)
  const limitText = getLimitBadgeLabel(config.limit);
  ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
  const pillW = ctx.measureText(limitText).width + 26;
  const pillX = CARD_X + CARD_W - 34 - pillW;
  const pillY = cardY + 18;
  drawRoundedRect(ctx, pillX, pillY, pillW, 28, 6);
  ctx.fillStyle = 'rgba(212, 175, 55, 0.14)';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
  ctx.stroke();
  ctx.fillStyle = accentGoldBright;
  ctx.textAlign = 'center';
  ctx.fillText(limitText, pillX + pillW / 2, pillY + 14.5);

  // Main Heading Box (subtle glamour dark-blue & gold)
  const titleText = config.heading.toUpperCase();
  ctx.font = `800 ${p.titleFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const titleW = Math.min(CARD_W - 68, Math.max(460, ctx.measureText(titleText).width + 80));
  const titleH = config.limit === 5 ? 58 : 64;
  const titleX = CARD_X + (CARD_W - titleW) / 2;
  const titleY = cardY + (config.limit === 5 ? 54 : 60);

  drawRoundedRect(ctx, titleX, titleY, titleW, titleH, 11);
  const tBoxGrad = ctx.createLinearGradient(0, titleY, 0, titleY + titleH);
  tBoxGrad.addColorStop(0, isRed ? '#30111A' : '#12295B');
  tBoxGrad.addColorStop(1, isRed ? '#15070B' : '#060F24');
  ctx.fillStyle = tBoxGrad;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
  ctx.stroke();

  const tg = ctx.createLinearGradient(titleX + 28, 0, titleX + titleW - 28, 0);
  tg.addColorStop(0, 'transparent');
  tg.addColorStop(0.5, 'rgba(245, 215, 110, 0.78)');
  tg.addColorStop(1, 'transparent');
  ctx.fillStyle = tg;
  ctx.fillRect(titleX + 28, titleY, titleW - 56, 1.5);

  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, titleText, titleW - 36), CARD_X + CARD_W / 2, titleY + titleH / 2 + 1);

  // Format | Season Subtitle (prominent & crisp)
  ctx.fillStyle = isRed ? '#FECDD3' : '#BFDBFE';
  ctx.font = `700 ${p.subtitleFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const baseSub = config.subtitle.toUpperCase();
  const fullSub = config.categoryTag
    ? `${baseSub}   •   ${config.categoryTag.toUpperCase()}`
    : baseSub;
  ctx.fillText(
    truncateText(ctx, fullSub, CARD_W - 64),
    CARD_X + CARD_W / 2,
    titleY + titleH + (config.limit === 5 ? 25 : 30)
  );

  ctx.fillStyle = isRed ? 'rgba(92, 29, 40, 0.95)' : 'rgba(30, 58, 138, 0.95)';
  ctx.fillRect(CARD_X, cardY + p.headerH - 1.5, CARD_W, 1.5);

  // 4. Table Column Geometry
  const totalWeight = config.columns.reduce((acc, c) => acc + c.width, 0);
  const innerPadX = 28;
  const usableW = CARD_W - innerPadX * 2;
  const colRects: { x: number; w: number; col: PosterColumn }[] = [];
  let cursorX = CARD_X + innerPadX;
  for (const col of config.columns) {
    const cw = (col.width / totalWeight) * usableW;
    colRects.push({ x: cursorX, w: cw, col });
    cursorX += cw;
  }

  // Table Header Bar
  const thY = cardY + p.headerH;
  ctx.fillStyle = theadBg;
  ctx.fillRect(CARD_X, thY, CARD_W, p.tableHeadH);
  ctx.fillStyle = borderColor;
  ctx.fillRect(CARD_X, thY + p.tableHeadH - 1.5, CARD_W, 1.5);

  ctx.font = `800 ${p.headLabelFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = isRed ? 'rgba(255, 228, 230, 0.85)' : 'rgba(191, 219, 254, 0.92)';
  ctx.textBaseline = 'middle';
  for (const { x, w, col } of colRects) {
    if (col.align === 'left') {
      ctx.textAlign = 'left';
      ctx.fillText(col.label.toUpperCase(), x + 8, thY + p.tableHeadH / 2 + 0.5);
    } else if (col.align === 'right') {
      ctx.textAlign = 'right';
      ctx.fillText(col.label.toUpperCase(), x + w - 8, thY + p.tableHeadH / 2 + 0.5);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(col.label.toUpperCase(), x + w / 2, thY + p.tableHeadH / 2 + 0.5);
    }
  }

  // 5. Render Rows (large, legible, high contrast, zero white glow)
  let rowY = thY + p.tableHeadH;
  if (slicedRows.length === 0) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      'No qualifying records available for this selection.',
      CARD_X + CARD_W / 2,
      rowY + EMPTY_H / 2
    );
    rowY += EMPTY_H;
  } else {
    slicedRows.forEach((row, idx) => {
      const isRank1 = row.rank === 1;
      const isRank2 = row.rank === 2;
      const isRank3 = row.rank === 3;
      const rh = isRank1 || (idx === 0 && row.rank === null) ? rowH1 : rowH;
      const teamHex = row.colorHex || accentGold;

      if (config.isTeamColorMode) {
        const rg = ctx.createLinearGradient(CARD_X, 0, CARD_X + CARD_W, 0);
        rg.addColorStop(0, hexToRgba(teamHex, isRank1 ? 0.54 : isRank2 ? 0.45 : 0.4));
        rg.addColorStop(0.65, hexToRgba(teamHex, isRank1 ? 0.3 : isRank2 ? 0.22 : 0.18));
        rg.addColorStop(1, hexToRgba(teamHex, isRank1 ? 0.18 : 0.12));
        ctx.fillStyle = surfaceBg;
        ctx.fillRect(CARD_X, rowY, CARD_W, rh);
        ctx.fillStyle = rg;
        ctx.fillRect(CARD_X, rowY, CARD_W, rh);

        if (isRank1) {
          ctx.fillStyle = teamHex;
          ctx.fillRect(CARD_X, rowY, CARD_W, 2.5);
          ctx.fillRect(CARD_X, rowY, 7, rh);
        } else {
          ctx.fillStyle = teamHex;
          ctx.fillRect(CARD_X, rowY, isRank2 || isRank3 ? 6 : 5, rh);
        }

        if (isRank2 || isRank3) {
          const glow = ctx.createLinearGradient(CARD_X, 0, CARD_X + CARD_W * 0.48, 0);
          glow.addColorStop(0, hexToRgba(teamHex, isRank2 ? 0.3 : 0.2));
          glow.addColorStop(1, 'transparent');
          ctx.fillStyle = glow;
          ctx.fillRect(CARD_X, rowY, CARD_W * 0.48, rh);
        }
      } else {
        if (isRank1) {
          const rg = ctx.createLinearGradient(CARD_X, 0, CARD_X + CARD_W, 0);
          rg.addColorStop(0, isRed ? '#301119' : '#122E6A');
          rg.addColorStop(0.5, isRed ? 'rgba(185, 28, 60, 0.38)' : 'rgba(37, 99, 235, 0.38)');
          rg.addColorStop(1, isRed ? '#1A0A0E' : '#091A3B');
          ctx.fillStyle = rg;
          ctx.fillRect(CARD_X, rowY, CARD_W, rh);
          ctx.fillStyle = accentGold;
          ctx.fillRect(CARD_X, rowY, 6, rh);
          ctx.fillRect(CARD_X, rowY, CARD_W, 2.5);
        } else if (isRank2) {
          ctx.fillStyle = isRed ? '#220E13' : '#0C224E';
          ctx.fillRect(CARD_X, rowY, CARD_W, rh);
          ctx.fillStyle = primaryAccent;
          ctx.fillRect(CARD_X, rowY, 5, rh);
        } else if (isRank3) {
          ctx.fillStyle = isRed ? '#1C0B10' : '#0A1A3A';
          ctx.fillRect(CARD_X, rowY, CARD_W, rh);
          ctx.fillStyle = accentGold;
          ctx.fillRect(CARD_X, rowY, 5, rh);
        } else {
          ctx.fillStyle = idx % 2 === 0 ? surfaceBg : isRed ? '#1D0C10' : '#091632';
          ctx.fillRect(CARD_X, rowY, CARD_W, rh);
        }
      }

      // Row divider
      ctx.fillStyle = config.isTeamColorMode
        ? hexToRgba(teamHex, 0.32)
        : isRed
          ? 'rgba(185, 45, 70, 0.28)'
          : 'rgba(30, 64, 175, 0.45)';
      ctx.fillRect(CARD_X, rowY + rh - 1, CARD_W, 1);

      const leftDark =
        config.isTeamColorMode &&
        getBestContrastTextColor(teamHex, 0.42, surfaceBg) === '#0B0B0D';
      const rightDark =
        config.isTeamColorMode &&
        getBestContrastTextColor(teamHex, 0.16, surfaceBg) === '#0B0B0D';

      const cy = rowY + rh / 2;

      for (const { x, w, col } of colRects) {
        if (col.key === 'rank') {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const rankTxt = row.isTied ? '=' : row.rank !== null ? String(row.rank) : '—';
          ctx.fillStyle = config.isTeamColorMode
            ? leftDark
              ? '#0B0B0D'
              : '#FFFFFF'
            : isRank1
              ? accentGoldBright
              : '#FFFFFF';
          ctx.font = `800 ${isRank1 ? p.rank1Font : p.rankFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
          ctx.fillText(rankTxt, x + w / 2, cy + 0.5);
        } else if (col.key === 'move') {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const d = row.moveDelta;
          if (d !== null && d !== undefined && d > 0) {
            ctx.fillStyle = leftDark ? '#065F46' : '#34D399';
            ctx.font = `800 ${p.moveFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
            ctx.fillText(`▲ +${d}`, x + w / 2, cy + 0.5);
          } else if (d !== null && d !== undefined && d < 0) {
            ctx.fillStyle = leftDark ? '#9F1239' : '#FB7185';
            ctx.font = `800 ${p.moveFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
            ctx.fillText(`▼ ${d}`, x + w / 2, cy + 0.5);
          } else {
            ctx.fillStyle = config.isTeamColorMode
              ? leftDark
                ? 'rgba(11,11,13,0.52)'
                : 'rgba(255,255,255,0.56)'
              : '#64748B';
            ctx.font = `700 ${p.moveFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
            ctx.fillText('—', x + w / 2, cy + 0.5);
          }
        } else if (col.key === 'entity') {
          const hasBadge = Boolean(row.logoUrl || row.shortCode);
          let tx = x + 8;
          if (hasBadge) {
            const bSize = isRank1 ? p.logo1Size : p.logoSize;
            const img = row.logoUrl ? logoMap.get(row.logoUrl) ?? null : null;
            drawCrestOrBadge(
              ctx,
              tx,
              cy - bSize / 2,
              bSize,
              teamHex,
              row.shortCode,
              img,
              config.isTeamColorMode
            );
            tx += bSize + 15;
          } else if (config.isTeamColorMode) {
            // Crisp team-color swatch indicator for players without uploaded logos
            const dotSize = 10;
            ctx.fillStyle = teamHex;
            ctx.beginPath();
            ctx.arc(tx + dotSize / 2, cy, dotSize / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 1.25;
            ctx.strokeStyle = leftDark ? 'rgba(11,11,13,0.35)' : 'rgba(255,255,255,0.4)';
            ctx.stroke();
            tx += dotSize + 12;
          }

          const maxTextW = x + w - tx - 10;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const nameSize = isRank1 ? p.name1Font : p.nameFont;
          ctx.font = `${isRank1 ? '800' : '700'} ${nameSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
          const nameLines = wrapNameLines(ctx, row.name, maxTextW);

          ctx.fillStyle = config.isTeamColorMode
            ? leftDark
              ? '#0B0B0D'
              : '#FFFFFF'
            : '#F8FAFC';

          if (nameLines.length === 2) {
            const lineGap = nameSize + 3;
            const hasSub = Boolean(row.subtitle && rh >= 74);
            const startY = hasSub ? cy - lineGap * 0.72 : cy - lineGap * 0.5;
            ctx.fillText(nameLines[0], tx, startY);
            ctx.fillText(nameLines[1], tx, startY + lineGap);
            if (hasSub && row.subtitle) {
              ctx.fillStyle = config.isTeamColorMode
                ? leftDark
                  ? 'rgba(11,11,13,0.72)'
                  : 'rgba(255,255,255,0.78)'
                : '#94A3B8';
              ctx.font = `600 ${p.subFont - 1}px "Plus Jakarta Sans", system-ui, sans-serif`;
              ctx.fillText(truncateText(ctx, row.subtitle, maxTextW), tx, startY + lineGap * 1.85);
            }
          } else if (row.subtitle) {
            ctx.fillText(nameLines[0], tx, cy - 9.5);
            ctx.fillStyle = config.isTeamColorMode
              ? leftDark
                ? 'rgba(11,11,13,0.72)'
                : 'rgba(255,255,255,0.78)'
              : '#94A3B8';
            ctx.font = `600 ${p.subFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
            ctx.fillText(truncateText(ctx, row.subtitle, maxTextW), tx, cy + 12.5);
          } else {
            ctx.fillText(nameLines[0], tx, cy + 0.5);
          }
        } else {
          const val = row.values[col.key] ?? '—';
          ctx.textAlign = col.align === 'right' ? 'right' : col.align === 'left' ? 'left' : 'center';
          ctx.textBaseline = 'middle';
          const vx = col.align === 'right' ? x + w - 8 : col.align === 'left' ? x + 8 : x + w / 2;

          if (col.highlight) {
            ctx.fillStyle = config.isTeamColorMode
              ? rightDark
                ? '#0B0B0D'
                : '#FFFFFF'
              : isRed
                ? isRank1
                  ? '#FDA4AF'
                  : '#FDE2E7'
                : isRank1
                  ? accentGoldBright
                  : '#DBEAFE';
            ctx.font = `800 ${isRank1 ? p.rating1Font : p.ratingFont}px "JetBrains Mono", ui-monospace, monospace`;
          } else {
            ctx.fillStyle = config.isTeamColorMode
              ? rightDark
                ? 'rgba(11,11,13,0.9)'
                : 'rgba(255,255,255,0.9)'
              : isRank1
                ? '#F1F5F9'
                : '#CBD5E1';
            ctx.font = `${isRank1 ? '700' : '600'} ${p.statFont}px "JetBrains Mono", ui-monospace, monospace`;
          }
          ctx.fillText(val, vx, cy + 0.5);
        }
      }

      rowY += rh;
    });
  }

  // Clean breathing space if fewer entries than the fixed preset height
  if (extraSpace > 0) {
    ctx.fillStyle = surfaceBg;
    ctx.fillRect(CARD_X, rowY, CARD_W, extraSpace);
    rowY += extraSpace;
  }

  // 6. Footer Bar
  ctx.fillStyle = isRed ? '#14090C' : '#061127';
  ctx.fillRect(CARD_X, rowY, CARD_W, p.footerH);
  ctx.fillStyle = isRed ? 'rgba(92, 29, 40, 0.75)' : 'rgba(30, 58, 138, 0.75)';
  ctx.fillRect(CARD_X, rowY, CARD_W, 1.5);

  ctx.textBaseline = 'middle';
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = isRed ? 'rgba(255, 228, 230, 0.72)' : 'rgba(191, 219, 254, 0.78)';
  ctx.textAlign = 'left';
  ctx.fillText(
    config.footerLeft ?? 'Official FCC Ranking System  •  Friends Cricket Council',
    CARD_X + 30,
    rowY + p.footerH / 2
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(245, 215, 110, 0.9)';
  ctx.font = '700 12.5px "Plus Jakarta Sans", system-ui, sans-serif';
  const dateStr = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  ctx.fillText(
    config.footerRight ?? `${slicedRows.length} Ranked  •  ${dateStr}`,
    CARD_X + CARD_W - 30,
    rowY + p.footerH / 2
  );

  ctx.restore();

  return canvas.toDataURL('image/png', 1.0);
}

/** Triggers a direct PNG download on desktop & mobile browsers. */
export function triggerPngDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

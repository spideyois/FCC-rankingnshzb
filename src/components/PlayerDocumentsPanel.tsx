import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { generateId } from '../storage/fccStorage';
import {
  arrayBufferToBase64,
  base64ToUint8Array,
  createCompressedImageDataUrl,
  extractStatsFromImageSource,
  extractStatsFromPdfBytes,
} from '../engine/pdfExtractor';
import {
  applyPdfImportToDatabase,
  computePdfFileHash,
  deletePdfImportFromDatabase,
  findDuplicatePlayerDocument,
  getDocumentsForPlayer,
  matchSinglePlayerFromRows,
  PlayerIdentityMatchStatus,
} from '../engine/pdfImportManager';
import {
  calculateBattingEntryBreakdown,
  calculateBowlingEntryPoints,
  calculateEconomyRate,
  calculateStrikeRate,
  formatDecimal2,
  formatPointsDisplay,
  getEffectiveBattingRules,
  getEffectiveBowlingRules,
  getMinInningsForSeason,
  getUnifiedSeasonsForFormat,
  oversToBalls,
} from '../engine/playerRankingEngine';
import { FCCDatabase, TournamentFormat } from '../types/fcc';
import {
  DocumentCategory,
  DocumentKind,
  PdfBattingRow,
  PdfBowlingRow,
  PdfExtractionMethod,
  PdfImportRecord,
  Player,
} from '../types/players';

interface PlayerDocumentsPanelProps {
  db: FCCDatabase;
  player: Player;
  defaultFormat: TournamentFormat;
  defaultTeamId?: string;
  canEdit: boolean;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onRequestAdminUnlock?: () => void;
}

interface IndividualDraft {
  replaceImportId?: string;
  fileName: string;
  fileSize: number;
  fileHash: string;
  mimeType: string;
  documentKind: DocumentKind;
  documentCategory: DocumentCategory;
  format: TournamentFormat;
  seasonNumber: number;
  teamId: string;
  extractionMethod: PdfExtractionMethod;
  detectedColumns: string[];
  warnings: string[];
  rawTextPreview: string;
  previewDataUrl?: string;
  storedPdfBase64?: string;
  notes: string;
  identityStatus: PlayerIdentityMatchStatus;
  recognizedName: string;
  identityConfirmed: boolean;
  allBattingCandidates: PdfBattingRow[];
  allBowlingCandidates: PdfBowlingRow[];
  battingRow: PdfBattingRow | null;
  bowlingRow: PdfBowlingRow | null;
}

const MAX_STORED_PDF_BYTES = 350_000;
const SELECT_CLASS =
  'h-9 px-2.5 text-xs bg-[var(--site-bg)] text-[var(--site-text)] border border-[var(--site-border)] rounded-[4px] focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)]';
const STAT_INPUT_CLASS =
  'w-full h-8 px-2 text-center text-xs bg-[var(--site-bg)] text-[var(--site-text)] border border-[var(--site-border)] rounded-[4px] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)]';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseNullableNum(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function detectDocumentKind(file: File): DocumentKind {
  const lower = file.name.toLowerCase();
  if (file.type === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(lower)) return 'image';
  return 'other';
}

function makeBlankBattingRow(player: Player, teamId: string): PdfBattingRow {
  return {
    rowId: generateId('pbr'),
    playerId: player.id,
    playerName: player.name,
    rawPlayerName: player.name,
    teamId,
    innings: null,
    runs: null,
    count30: null,
    count50: null,
    count70: null,
    count100: null,
    final30: null,
    final50: null,
    final70: null,
    final100: null,
    ducks: null,
    notOuts: null,
    ballsFaced: null,
    strikeRatePdf: null,
    warnings: [],
  };
}

function makeBlankBowlingRow(player: Player, teamId: string): PdfBowlingRow {
  return {
    rowId: generateId('pwr'),
    playerId: player.id,
    playerName: player.name,
    rawPlayerName: player.name,
    teamId,
    matches: null,
    innings: null,
    overs: null,
    ballsBowled: null,
    runsConceded: null,
    wickets: null,
    maidens: null,
    dotBalls: null,
    wides: null,
    noBalls: null,
    count3W: null,
    count4W: null,
    count5W: null,
    final3W: null,
    final4W: null,
    final5W: null,
    hatTricks: null,
    finalWickets: null,
    economyPdf: null,
    warnings: [],
  };
}

function summarizeRecordStats(rec: PdfImportRecord, playerId: string): string {
  const cat = rec.documentCategory ?? rec.pdfType;
  if (cat === 'other') return rec.notes ? rec.notes.slice(0, 60) : 'Reference document';
  if (rec.pdfType === 'batting') {
    const r = (rec.battingRows ?? []).find((x) => x.playerId === playerId);
    if (!r) return 'No batting row';
    const sr =
      r.runs !== null && r.ballsFaced !== null && r.ballsFaced > 0
        ? formatDecimal2(calculateStrikeRate(r.runs, r.ballsFaced))
        : r.strikeRatePdf !== null
          ? formatDecimal2(r.strikeRatePdf)
          : '—';
    return `${r.innings ?? '?'} Inn · ${r.runs ?? '?'} Runs · ${r.ballsFaced ?? '?'} B · SR ${sr}`;
  }
  const r = (rec.bowlingRows ?? []).find((x) => x.playerId === playerId);
  if (!r) return 'No bowling row';
  const balls = r.ballsBowled ?? (r.overs !== null ? oversToBalls(r.overs) : 0);
  const econ =
    r.runsConceded !== null && balls > 0
      ? formatDecimal2(calculateEconomyRate(r.runsConceded, balls))
      : r.economyPdf !== null
        ? formatDecimal2(r.economyPdf)
        : '—';
  return `${r.innings ?? '?'} Inn · ${r.overs ?? '?'} Ov · ${r.wickets ?? '?'} Wkts · Econ ${econ}`;
}

export function PlayerDocumentsPanel({
  db,
  player,
  defaultFormat,
  defaultTeamId,
  canEdit,
  onUpdateDb,
  onRequestAdminUnlock,
}: PlayerDocumentsPanelProps) {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [format, setFormat] = useState<TournamentFormat>(defaultFormat);
  const [seasonNumber, setSeasonNumber] = useState<number>(1);
  const [teamId, setTeamId] = useState<string>(defaultTeamId || db.teams[0]?.id || '');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('batting');
  const [forceOcr, setForceOcr] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'warning';
    text: string;
  } | null>(null);

  const [draft, setDraft] = useState<IndividualDraft | null>(null);
  const [duplicateInfo, setDuplicateInfo] = useState<{
    exactForPlayer: PdfImportRecord | null;
    matchingTeamImport: PdfImportRecord | null;
  } | null>(null);

  const [viewingDoc, setViewingDoc] = useState<PdfImportRecord | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<PdfImportRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showRawText, setShowRawText] = useState(false);

  const battingRules = useMemo(() => getEffectiveBattingRules(db), [db]);
  const bowlingRules = useMemo(() => getEffectiveBowlingRules(db), [db]);
  const teamMap = useMemo(() => new Map(db.teams.map((t) => [t.id, t])), [db.teams]);

  const seasonOptions = useMemo(() => {
    const unified = getUnifiedSeasonsForFormat(db, format).map((s) => s.seasonNumber);
    const maxS = Math.max(8, ...unified, seasonNumber);
    const arr: number[] = [];
    for (let i = 1; i <= maxS; i++) arr.push(i);
    return arr;
  }, [db, format, seasonNumber]);

  const playerDocs = useMemo(
    () => getDocumentsForPlayer(db, player.id),
    [db, player.id]
  );

  const processFile = async (
    file: File,
    opts?: {
      overrideRecord?: PdfImportRecord;
      forceOcrOverride?: boolean;
    }
  ) => {
    const targetFormat = opts?.overrideRecord?.format ?? format;
    const targetSeason = opts?.overrideRecord?.seasonNumber ?? seasonNumber;
    const targetTeamId = opts?.overrideRecord?.teamId ?? teamId;
    const targetCategory: DocumentCategory =
      opts?.overrideRecord
        ? (opts.overrideRecord.documentCategory ?? opts.overrideRecord.pdfType)
        : docCategory;

    if (!targetTeamId && db.teams.length > 0) {
      setStatusBanner({ type: 'error', text: 'Please select the Team represented before uploading.' });
      return;
    }

    const kind = detectDocumentKind(file);
    setStatusBanner(null);
    setDuplicateInfo(null);
    setShowRawText(false);
    setIsProcessing(true);
    setProgressText('Reading file…');
    setProgressPct(8);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const fileHash = await computePdfFileHash(arrayBuffer);

      // Duplicate prevention check (skip when explicitly replacing/reprocessing same doc)
      if (!opts?.overrideRecord) {
        const dup = findDuplicatePlayerDocument(
          db,
          fileHash,
          player.id,
          targetCategory,
          targetSeason,
          targetFormat
        );
        if (dup.exactForPlayer || dup.matchingTeamImport) {
          setDuplicateInfo(dup);
        }
      }

      const storedPdfBase64 =
        kind === 'pdf' && file.size <= MAX_STORED_PDF_BYTES
          ? arrayBufferToBase64(arrayBuffer)
          : undefined;

      const previewDataUrl =
        kind === 'image'
          ? await createCompressedImageDataUrl(file, 1100, 0.72)
          : undefined;

      // Reference-only 'Other' document
      if (targetCategory === 'other') {
        setDraft({
          replaceImportId: opts?.overrideRecord?.id,
          fileName: file.name,
          fileSize: file.size,
          fileHash,
          mimeType: file.type || 'application/octet-stream',
          documentKind: kind,
          documentCategory: 'other',
          format: targetFormat,
          seasonNumber: targetSeason,
          teamId: targetTeamId,
          extractionMethod: 'manual',
          detectedColumns: [],
          warnings: [],
          rawTextPreview: '',
          previewDataUrl,
          storedPdfBase64,
          notes: opts?.overrideRecord?.notes ?? '',
          identityStatus: 'exact',
          recognizedName: player.name,
          identityConfirmed: true,
          allBattingCandidates: [],
          allBowlingCandidates: [],
          battingRow: null,
          bowlingRow: null,
        });
        setProgressPct(100);
        setProgressText('Document attached — verify details and click Confirm & Save.');
        return;
      }

      if (kind === 'other') {
        setStatusBanner({
          type: 'warning',
          text: 'Unsupported file format for automatic extraction. Choose "Other" document type to attach it, or upload a PDF/image scorecard.',
        });
        setIsProcessing(false);
        return;
      }

      const extraction =
        kind === 'pdf'
          ? await extractStatsFromPdfBytes(
              new Uint8Array(arrayBuffer),
              targetCategory,
              [player],
              targetTeamId,
              {
                forceOcr: opts?.forceOcrOverride ?? forceOcr,
                targetPlayer: player,
                onProgress: (status, pct) => {
                  setProgressText(status);
                  setProgressPct(pct);
                },
              }
            )
          : await extractStatsFromImageSource(
              previewDataUrl || file,
              targetCategory,
              [player],
              targetTeamId,
              {
                targetPlayer: player,
                onProgress: (status, pct) => {
                  setProgressText(status);
                  setProgressPct(pct);
                },
              }
            );

      if (targetCategory === 'batting') {
        const match = matchSinglePlayerFromRows(extraction.battingRows, player);
        const isolated = match.selectedRow
          ? { ...match.selectedRow, playerId: player.id, playerName: player.name, teamId: targetTeamId }
          : extraction.battingRows.length === 0
            ? makeBlankBattingRow(player, targetTeamId)
            : null;

        setDraft({
          replaceImportId: opts?.overrideRecord?.id,
          fileName: file.name,
          fileSize: file.size,
          fileHash,
          mimeType: file.type || (kind === 'pdf' ? 'application/pdf' : 'image/jpeg'),
          documentKind: kind,
          documentCategory: 'batting',
          format: targetFormat,
          seasonNumber: targetSeason,
          teamId: targetTeamId,
          extractionMethod: extraction.extractionMethod,
          detectedColumns: extraction.detectedColumns,
          warnings: [
            ...(extraction.battingRows.length > 1
              ? [
                  `Detected ${extraction.battingRows.length} players in this document — isolating ONLY ${player.name}'s statistics.`,
                ]
              : []),
            ...extraction.warnings,
          ],
          rawTextPreview: extraction.rawTextPreview,
          previewDataUrl,
          storedPdfBase64,
          notes: opts?.overrideRecord?.notes ?? '',
          identityStatus: match.status,
          recognizedName: match.recognizedName,
          identityConfirmed: match.status === 'exact',
          allBattingCandidates: extraction.battingRows,
          allBowlingCandidates: [],
          battingRow: isolated,
          bowlingRow: null,
        });
      } else {
        const match = matchSinglePlayerFromRows(extraction.bowlingRows, player);
        const isolated = match.selectedRow
          ? { ...match.selectedRow, playerId: player.id, playerName: player.name, teamId: targetTeamId }
          : extraction.bowlingRows.length === 0
            ? makeBlankBowlingRow(player, targetTeamId)
            : null;

        setDraft({
          replaceImportId: opts?.overrideRecord?.id,
          fileName: file.name,
          fileSize: file.size,
          fileHash,
          mimeType: file.type || (kind === 'pdf' ? 'application/pdf' : 'image/jpeg'),
          documentKind: kind,
          documentCategory: 'bowling',
          format: targetFormat,
          seasonNumber: targetSeason,
          teamId: targetTeamId,
          extractionMethod: extraction.extractionMethod,
          detectedColumns: extraction.detectedColumns,
          warnings: [
            ...(extraction.bowlingRows.length > 1
              ? [
                  `Detected ${extraction.bowlingRows.length} players in this document — isolating ONLY ${player.name}'s statistics.`,
                ]
              : []),
            ...extraction.warnings,
          ],
          rawTextPreview: extraction.rawTextPreview,
          previewDataUrl,
          storedPdfBase64,
          notes: opts?.overrideRecord?.notes ?? '',
          identityStatus: match.status,
          recognizedName: match.recognizedName,
          identityConfirmed: match.status === 'exact',
          allBattingCandidates: [],
          allBowlingCandidates: extraction.bowlingRows,
          battingRow: null,
          bowlingRow: isolated,
        });
      }
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to read uploaded file.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReprocessStored = async (rec: PdfImportRecord) => {
    const cat = rec.documentCategory ?? rec.pdfType;
    if (cat === 'other') {
      handleEditExisting(rec);
      return;
    }

    if (rec.storedPdfBase64) {
      try {
        const bytes = base64ToUint8Array(rec.storedPdfBase64);
        const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        const file = new File([ab], rec.fileName, { type: 'application/pdf' });
        await processFile(file, { overrideRecord: rec, forceOcrOverride: forceOcr });
        return;
      } catch {
        // Fall through to prompt
      }
    }

    if (rec.previewDataUrl) {
      setStatusBanner(null);
      setIsProcessing(true);
      setProgressText('Reprocessing stored scorecard photo…');
      setProgressPct(20);
      try {
        const extraction = await extractStatsFromImageSource(
          rec.previewDataUrl,
          rec.pdfType,
          [player],
          rec.teamId,
          {
            targetPlayer: player,
            onProgress: (status, pct) => {
              setProgressText(status);
              setProgressPct(pct);
            },
          }
        );

        if (rec.pdfType === 'batting') {
          const match = matchSinglePlayerFromRows(extraction.battingRows, player);
          setDraft({
            replaceImportId: rec.id,
            fileName: rec.fileName,
            fileSize: rec.fileSize,
            fileHash: rec.fileHash,
            mimeType: rec.mimeType || 'image/jpeg',
            documentKind: 'image',
            documentCategory: 'batting',
            format: rec.format,
            seasonNumber: rec.seasonNumber,
            teamId: rec.teamId,
            extractionMethod: extraction.extractionMethod,
            detectedColumns: extraction.detectedColumns,
            warnings: extraction.warnings,
            rawTextPreview: extraction.rawTextPreview,
            previewDataUrl: rec.previewDataUrl,
            notes: rec.notes ?? '',
            identityStatus: match.status,
            recognizedName: match.recognizedName,
            identityConfirmed: match.status === 'exact',
            allBattingCandidates: extraction.battingRows,
            allBowlingCandidates: [],
            battingRow: match.selectedRow
              ? { ...match.selectedRow, playerId: player.id, playerName: player.name, teamId: rec.teamId }
              : makeBlankBattingRow(player, rec.teamId),
            bowlingRow: null,
          });
        } else {
          const match = matchSinglePlayerFromRows(extraction.bowlingRows, player);
          setDraft({
            replaceImportId: rec.id,
            fileName: rec.fileName,
            fileSize: rec.fileSize,
            fileHash: rec.fileHash,
            mimeType: rec.mimeType || 'image/jpeg',
            documentKind: 'image',
            documentCategory: 'bowling',
            format: rec.format,
            seasonNumber: rec.seasonNumber,
            teamId: rec.teamId,
            extractionMethod: extraction.extractionMethod,
            detectedColumns: extraction.detectedColumns,
            warnings: extraction.warnings,
            rawTextPreview: extraction.rawTextPreview,
            previewDataUrl: rec.previewDataUrl,
            notes: rec.notes ?? '',
            identityStatus: match.status,
            recognizedName: match.recognizedName,
            identityConfirmed: match.status === 'exact',
            allBattingCandidates: [],
            allBowlingCandidates: extraction.bowlingRows,
            battingRow: null,
            bowlingRow: match.selectedRow
              ? { ...match.selectedRow, playerId: player.id, playerName: player.name, teamId: rec.teamId }
              : makeBlankBowlingRow(player, rec.teamId),
          });
        }
      } catch (err) {
        setStatusBanner({
          type: 'error',
          text: err instanceof Error ? err.message : 'Failed to reprocess image.',
        });
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    // Large PDF wasn't cached offline -> prompt user to pick the file to replace/reprocess
    setReplaceTarget(rec);
    replaceInputRef.current?.click();
  };

  const handleEditExisting = (rec: PdfImportRecord) => {
    const cat = rec.documentCategory ?? rec.pdfType;
    const batRow =
      cat === 'batting'
        ? (rec.battingRows ?? []).find((r) => r.playerId === player.id) ??
          (rec.battingRows ?? [])[0] ??
          makeBlankBattingRow(player, rec.teamId)
        : null;
    const bowlRow =
      cat === 'bowling'
        ? (rec.bowlingRows ?? []).find((r) => r.playerId === player.id) ??
          (rec.bowlingRows ?? [])[0] ??
          makeBlankBowlingRow(player, rec.teamId)
        : null;

    setDuplicateInfo(null);
    setStatusBanner(null);
    setDraft({
      replaceImportId: rec.id,
      fileName: rec.fileName,
      fileSize: rec.fileSize,
      fileHash: rec.fileHash,
      mimeType: rec.mimeType || 'application/octet-stream',
      documentKind: rec.documentKind ?? 'pdf',
      documentCategory: cat,
      format: rec.format,
      seasonNumber: rec.seasonNumber,
      teamId: rec.teamId,
      extractionMethod: rec.extractionMethod,
      detectedColumns: rec.detectedColumns,
      warnings: rec.warnings,
      rawTextPreview: rec.extractedRawText ?? '',
      previewDataUrl: rec.previewDataUrl,
      storedPdfBase64: rec.storedPdfBase64,
      notes: rec.notes ?? '',
      identityStatus: 'exact',
      recognizedName: player.name,
      identityConfirmed: true,
      allBattingCandidates: [],
      allBowlingCandidates: [],
      battingRow: batRow ? { ...batRow, playerId: player.id, playerName: player.name } : null,
      bowlingRow: bowlRow ? { ...bowlRow, playerId: player.id, playerName: player.name } : null,
    });
  };

  const handleConfirmSave = () => {
    if (!draft) return;

    if (draft.documentCategory !== 'other') {
      if (!draft.identityConfirmed) {
        setStatusBanner({
          type: 'error',
          text: `Please verify that the extracted data belongs to ${player.name} before saving.`,
        });
        return;
      }
      if (draft.documentCategory === 'batting' && !draft.battingRow) {
        setStatusBanner({
          type: 'error',
          text: 'Select the player row (or enter stats manually) before confirming.',
        });
        return;
      }
      if (draft.documentCategory === 'bowling' && !draft.bowlingRow) {
        setStatusBanner({
          type: 'error',
          text: 'Select the player row (or enter stats manually) before confirming.',
        });
        return;
      }
    }

    // Block accidental duplicate creation unless replacing
    if (!draft.replaceImportId && duplicateInfo?.exactForPlayer) {
      setStatusBanner({
        type: 'warning',
        text: 'This exact document is already saved for this player/season/type. Click "Replace Existing Instead" above to update it safely.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const record: PdfImportRecord = {
      id: draft.replaceImportId ?? generateId('doc'),
      fileName: draft.fileName,
      fileSize: draft.fileSize,
      fileHash: draft.fileHash,
      seasonNumber: draft.seasonNumber,
      format: draft.format,
      teamId: draft.teamId,
      pdfType: draft.documentCategory === 'bowling' ? 'bowling' : 'batting',
      documentCategory: draft.documentCategory,
      documentKind: draft.documentKind,
      mimeType: draft.mimeType,
      uploadScope: 'individual',
      targetPlayerId: player.id,
      targetPlayerName: player.name,
      identityVerified: draft.identityConfirmed,
      notes: draft.notes.trim() || undefined,
      previewDataUrl: draft.previewDataUrl,
      extractedRawText: draft.rawTextPreview || undefined,
      extractionMethod: draft.extractionMethod,
      status: draft.replaceImportId ? 'edited' : 'confirmed',
      uploadedAt: nowIso,
      updatedAt: nowIso,
      detectedColumns: draft.detectedColumns,
      warnings: draft.warnings,
      storedPdfBase64: draft.storedPdfBase64,
      battingRows:
        draft.documentCategory === 'batting' && draft.battingRow
          ? [
              {
                ...draft.battingRow,
                playerId: player.id,
                playerName: player.name,
                teamId: draft.teamId,
              },
            ]
          : [],
      bowlingRows:
        draft.documentCategory === 'bowling' && draft.bowlingRow
          ? [
              {
                ...draft.bowlingRow,
                playerId: player.id,
                playerName: player.name,
                teamId: draft.teamId,
                ballsBowled:
                  draft.bowlingRow.ballsBowled !== null
                    ? draft.bowlingRow.ballsBowled
                    : draft.bowlingRow.overs !== null
                      ? oversToBalls(draft.bowlingRow.overs)
                      : null,
              },
            ]
          : [],
    };

    const { nextDb } = applyPdfImportToDatabase(db, record, draft.replaceImportId);
    onUpdateDb(nextDb);
    setDraft(null);
    setDuplicateInfo(null);
    setStatusBanner({
      type: 'success',
      text:
        draft.documentCategory === 'other'
          ? `Saved "${record.fileName}" to ${player.name}'s document history.`
          : `Saved & recalculated ${player.name}'s ${draft.format} S-${draft.seasonNumber} ${draft.documentCategory} stats, career totals, achievements, and rankings.`,
    });
  };

  const handleDeleteDoc = (rec: PdfImportRecord) => {
    const nextDb = deletePdfImportFromDatabase(db, rec.id);
    onUpdateDb(nextDb);
    setConfirmDeleteId(null);
    if (viewingDoc?.id === rec.id) setViewingDoc(null);
    setStatusBanner({
      type: 'success',
      text: `Deleted "${rec.fileName}" and safely removed only its contributed statistics.`,
    });
  };

  const updateBatField = (field: keyof PdfBattingRow, raw: string) => {
    setDraft((prev) => {
      if (!prev || !prev.battingRow) return prev;
      return {
        ...prev,
        battingRow: {
          ...prev.battingRow,
          [field]: parseNullableNum(raw),
        },
      };
    });
  };

  const updateBowlField = (field: keyof PdfBowlingRow, raw: string) => {
    setDraft((prev) => {
      if (!prev || !prev.bowlingRow) return prev;
      const val = parseNullableNum(raw);
      const next: PdfBowlingRow = { ...prev.bowlingRow, [field]: val };
      if (field === 'overs' && val !== null) {
        next.ballsBowled = oversToBalls(val);
      }
      return { ...prev, bowlingRow: next };
    });
  };

  // Live points preview for draft
  const draftBatPreview = useMemo(() => {
    if (!draft || draft.documentCategory !== 'batting' || !draft.battingRow) return null;
    const r = draft.battingRow;
    const minInn = getMinInningsForSeason(draft.seasonNumber);
    const breakdown = calculateBattingEntryBreakdown(
      {
        id: 'preview',
        playerId: player.id,
        seasonNumber: draft.seasonNumber,
        format: draft.format,
        teamId: draft.teamId,
        innings: r.innings ?? 0,
        runs: r.runs ?? 0,
        count30: r.count30 ?? 0,
        count50: r.count50 ?? 0,
        count70: r.count70 ?? 0,
        count100: r.count100 ?? 0,
        final30: r.final30 ?? 0,
        final50: r.final50 ?? 0,
        final70: r.final70 ?? 0,
        final100: r.final100 ?? 0,
        ducks: r.ducks ?? 0,
        notOuts: r.notOuts ?? 0,
        ballsFaced: r.ballsFaced ?? 0,
        updatedAt: '',
      },
      battingRules,
      teamMap.get(draft.teamId)?.name ?? ''
    );
    return {
      minInn,
      sr:
        r.runs !== null && r.ballsFaced !== null && r.ballsFaced > 0
          ? calculateStrikeRate(r.runs, r.ballsFaced)
          : 0,
      points: breakdown.totalPoints,
      rating: breakdown.rating,
      meetsMin: (r.innings ?? 0) >= minInn,
    };
  }, [draft, player.id, battingRules, teamMap]);

  const draftBowlPreview = useMemo(() => {
    if (!draft || draft.documentCategory !== 'bowling' || !draft.bowlingRow) return null;
    const r = draft.bowlingRow;
    const minInn = getMinInningsForSeason(draft.seasonNumber);
    const balls = r.ballsBowled ?? (r.overs !== null ? oversToBalls(r.overs) : 0);
    const points = bowlingRules.configured
      ? calculateBowlingEntryPoints(
          {
            id: 'preview',
            playerId: player.id,
            seasonNumber: draft.seasonNumber,
            format: draft.format,
            teamId: draft.teamId,
            matches: r.matches ?? 0,
            innings: r.innings ?? 0,
            overs: r.overs ?? 0,
            ballsBowled: balls,
            runsConceded: r.runsConceded ?? 0,
            wickets: r.wickets ?? 0,
            maidens: r.maidens ?? 0,
            dotBalls: r.dotBalls ?? 0,
            wides: r.wides ?? 0,
            noBalls: r.noBalls ?? 0,
            count3W: r.count3W ?? 0,
            count4W: r.count4W ?? 0,
            count5W: r.count5W ?? 0,
            final3W: r.final3W ?? 0,
            final4W: r.final4W ?? 0,
            final5W: r.final5W ?? 0,
            hatTricks: r.hatTricks ?? 0,
            finalWickets: r.finalWickets ?? 0,
            updatedAt: '',
          },
          bowlingRules
        )
      : null;
    const inn = r.innings ?? 0;
    return {
      minInn,
      econ: r.runsConceded !== null && balls > 0 ? calculateEconomyRate(r.runsConceded, balls) : 0,
      points,
      rating: points !== null && inn > 0 ? points / inn : null,
      meetsMin: inn >= minInn,
    };
  }, [draft, player.id, bowlingRules]);

  return (
    <section className="space-y-4 pt-2 border-t border-[var(--site-border)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--site-accent-bright)] flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4" />
            Player Documents &amp; Statistics Upload
          </h3>
          <p className="text-[11px] text-[var(--site-text-muted)] mt-0.5">
            Linked strictly to <span className="font-semibold text-[var(--site-text-secondary)]">{player.name}</span>
            {' · '}ID: <span className="font-mono text-[var(--site-accent-bright)]">{player.id}</span>
          </p>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-bold rounded-[4px] border border-[var(--site-border)] bg-[var(--site-surface-alt)] text-[var(--site-text-secondary)]">
          {playerDocs.length} Document{playerDocs.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Status feedback banner */}
      {statusBanner && (
        <div
          className={`px-3.5 py-2.5 rounded-md border text-xs flex items-start justify-between gap-2 ${
            statusBanner.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : statusBanner.type === 'warning'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{statusBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Upload Area (Admin unlocked only) */}
      {canEdit ? (
        <div className="p-4 rounded-md border border-[var(--site-border)] bg-[var(--site-surface-alt)] space-y-3.5">
          {/* Season, Format, Team, Document Type selectors */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="space-y-1">
              <span className="text-[10.5px] font-bold uppercase text-[var(--site-text-muted)] block">
                Format
              </span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as TournamentFormat)}
                className={`${SELECT_CLASS} w-full`}
              >
                <option value="BIG">BIG Format</option>
                <option value="MINI">MINI Format</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10.5px] font-bold uppercase text-[var(--site-text-muted)] block">
                Season
              </span>
              <select
                value={seasonNumber}
                onChange={(e) => setSeasonNumber(Number(e.target.value))}
                className={`${SELECT_CLASS} w-full`}
              >
                {seasonOptions.map((s) => (
                  <option key={s} value={s}>
                    Season-{s} (Min {getMinInningsForSeason(s)} Inn)
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10.5px] font-bold uppercase text-[var(--site-text-muted)] block">
                Team Represented
              </span>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className={`${SELECT_CLASS} w-full`}
              >
                {db.teams.length === 0 ? (
                  <option value="">No teams yet</option>
                ) : (
                  db.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10.5px] font-bold uppercase text-[var(--site-text-muted)] block">
                Document Type
              </span>
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                className={`${SELECT_CLASS} w-full`}
              >
                <option value="batting">Batting Scorecard</option>
                <option value="bowling">Bowling Scorecard</option>
                <option value="other">Other Document</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--site-text-muted)]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={forceOcr}
                onChange={(e) => setForceOcr(e.target.checked)}
                className="accent-[var(--site-accent)]"
              />
              <span>Force OCR mode for scanned/low-text PDFs</span>
            </label>
            <span>Multi-player PDFs automatically isolate only {player.name}&apos;s stats</span>
          </div>

          {/* Drag-and-Drop / Click Upload Box */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void processFile(file);
            }}
            onClick={() => !isProcessing && uploadInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
                e.preventDefault();
                uploadInputRef.current?.click();
              }
            }}
            className={`rounded-md border-2 border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-[var(--site-accent)] bg-[var(--site-accent-soft)]'
                : 'border-[var(--site-border)] hover:border-[var(--site-accent)] bg-[var(--site-bg)]/60'
            }`}
          >
            <input
              ref={uploadInputRef}
              type="file"
              accept=".pdf,image/*,.csv,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void processFile(file);
              }}
            />
            {isProcessing ? (
              <div className="space-y-2 max-w-sm mx-auto">
                <Loader2 className="w-6 h-6 mx-auto animate-spin text-[var(--site-accent-bright)]" />
                <div className="text-xs font-semibold text-[var(--site-text)]">{progressText}</div>
                <div className="w-full h-1.5 rounded bg-black/40 overflow-hidden">
                  <div
                    className="h-full bg-[var(--site-accent)] transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center justify-center gap-2 text-[var(--site-accent-bright)]">
                  <Upload className="w-5 h-5" />
                  <FileImage className="w-5 h-5 opacity-80" />
                  <FileText className="w-5 h-5 opacity-80" />
                </div>
                <div className="text-xs font-bold text-[var(--site-text)]">
                  Upload PDF Scorecard, Photo, or Cricket Document for {player.name}
                </div>
                <div className="text-[11px] text-[var(--site-text-muted)]">
                  Supports text PDFs, scanned PDFs (OCR), PNG/JPG/WebP scorecard photos, and reference files
                </div>
              </div>
            )}
          </div>

          {/* Hidden replace file input */}
          <input
            ref={replaceInputRef}
            type="file"
            accept=".pdf,image/*,.csv,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file && replaceTarget) {
                const target = replaceTarget;
                setReplaceTarget(null);
                void processFile(file, { overrideRecord: target });
              }
            }}
          />
        </div>
      ) : (
        <div className="p-3.5 rounded-md border border-[var(--site-border)] bg-[var(--site-surface-alt)] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[var(--site-text-secondary)]">
            <Lock className="w-4 h-4 text-[var(--site-accent)] shrink-0" />
            <span>Admin lock is active. Unlock Admin Panel to upload, verify, replace, or delete player documents.</span>
          </div>
          {onRequestAdminUnlock && (
            <button
              type="button"
              onClick={onRequestAdminUnlock}
              className="px-3 py-1.5 rounded-[4px] bg-[var(--site-accent)] text-black font-bold text-[11px] cursor-pointer hover:opacity-90"
            >
              Unlock Admin
            </button>
          )}
        </div>
      )}

      {/* Duplicate Warning Banner */}
      {duplicateInfo && draft && !draft.replaceImportId && (
        <div className="p-3 rounded-md border border-amber-500/45 bg-amber-500/10 text-xs text-amber-200 space-y-2">
          {duplicateInfo.exactForPlayer && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Duplicate detected: <strong>{duplicateInfo.exactForPlayer.fileName}</strong> is already uploaded for {player.name} ({draft.format} S-{draft.seasonNumber}).
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) =>
                    prev ? { ...prev, replaceImportId: duplicateInfo.exactForPlayer!.id } : prev
                  )
                }
                className="px-2.5 py-1 rounded-[4px] bg-amber-500 text-black font-bold text-[11px] hover:bg-amber-400 cursor-pointer"
              >
                Replace Existing Instead
              </button>
            </div>
          )}
          {duplicateInfo.matchingTeamImport && (
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Note: This exact file was also imported under Team PDF Upload (<strong>{duplicateInfo.matchingTeamImport.fileName}</strong>). Confirming here will add to {player.name}&apos;s totals if not careful.
              </span>
            </div>
          )}
        </div>
      )}

      {/* PREVIEW & IDENTITY VERIFICATION PANEL (NEVER AUTO-SAVES!) */}
      {draft && canEdit && (
        <div className="p-4 rounded-md border-2 border-[var(--site-accent)]/60 bg-[var(--site-surface-alt)] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--site-border)] pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--site-accent-bright)]">
                  Preview &amp; Verify Before Saving
                </span>
                <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded-[3px] bg-[var(--site-bg)] border border-[var(--site-border)] text-[var(--site-text-secondary)]">
                  {draft.format} · S-{draft.seasonNumber} · {draft.documentCategory}
                </span>
                <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded-[3px] bg-[var(--site-bg)] border border-[var(--site-border)] text-[var(--site-text-muted)]">
                  {draft.extractionMethod === 'ocr'
                    ? 'OCR'
                    : draft.extractionMethod === 'mixed'
                      ? 'Text + OCR'
                      : draft.extractionMethod === 'manual'
                        ? 'Attachment'
                        : 'PDF Text'}
                </span>
                {draft.replaceImportId && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded-[3px] bg-blue-500/20 text-blue-300 border border-blue-500/40">
                    Updating Existing
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--site-text-muted)] mt-1">
                {draft.fileName} ({formatBytes(draft.fileSize)}) · Team:{' '}
                <strong className="text-[var(--site-text)]">{teamMap.get(draft.teamId)?.name ?? 'Unassigned'}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setDuplicateInfo(null);
              }}
              className="px-2.5 py-1 text-xs font-semibold border border-[var(--site-border)] rounded-[4px] text-[var(--site-text-muted)] hover:text-[var(--site-text)] cursor-pointer"
            >
              Discard
            </button>
          </div>

          {/* Photo preview (when image uploaded) */}
          {draft.previewDataUrl && (
            <div className="flex flex-col sm:flex-row items-start gap-3">
              <img
                src={draft.previewDataUrl}
                alt={`Uploaded scorecard preview: ${draft.fileName}`}
                className="w-full sm:w-56 max-h-48 object-contain rounded border border-[var(--site-border)] bg-black/50"
              />
              <div className="text-[11px] text-[var(--site-text-muted)] space-y-1 flex-1">
                <div className="font-semibold text-[var(--site-text)]">Uploaded Scorecard Image</div>
                {draft.detectedColumns.length > 0 && (
                  <div>Detected fields: <span className="text-[var(--site-text-secondary)]">{draft.detectedColumns.join(', ')}</span></div>
                )}
                <div>Verify every highlighted number against the image before confirming.</div>
              </div>
            </div>
          )}

          {/* Warnings */}
          {draft.warnings.length > 0 && (
            <div className="p-2.5 rounded border border-amber-500/35 bg-amber-500/10 text-[11px] text-amber-200 space-y-1">
              {draft.warnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Identity Verification Box */}
          {draft.documentCategory !== 'other' && (
            <div
              className={`p-3 rounded-md border text-xs space-y-2.5 ${
                draft.identityStatus === 'exact'
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : draft.identityStatus === 'possible'
                    ? 'border-amber-500/45 bg-amber-500/10'
                    : 'border-rose-500/45 bg-rose-500/10'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold">
                  <ShieldCheck
                    className={`w-4 h-4 shrink-0 ${
                      draft.identityStatus === 'exact'
                        ? 'text-emerald-400'
                        : draft.identityStatus === 'possible'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  />
                  <span>
                    Player Identity Check:{' '}
                    {draft.identityStatus === 'exact'
                      ? 'Exact Match'
                      : draft.identityStatus === 'possible'
                        ? 'Possible Match — Verify Carefully'
                        : draft.identityStatus === 'no_rows'
                          ? 'No Row Auto-Detected — Enter Manually Below'
                          : 'Name Mismatch — Confirm Row Selection'}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--site-text-secondary)]">
                  Target: <strong>{player.name}</strong>
                  {draft.recognizedName ? ` · Found: "${draft.recognizedName}"` : ''}
                </span>
              </div>

              {/* Multi-player selector: lets Admin pick ONLY the target player's row */}
              {((draft.documentCategory === 'batting' && draft.allBattingCandidates.length > 1) ||
                (draft.documentCategory === 'bowling' && draft.allBowlingCandidates.length > 1) ||
                (draft.identityStatus === 'mismatch' &&
                  (draft.allBattingCandidates.length > 0 || draft.allBowlingCandidates.length > 0))) && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--site-text)]">
                    Select ONLY {player.name}&apos;s row from this document:
                  </span>
                  <select
                    className={`${SELECT_CLASS} w-full`}
                    value={
                      draft.documentCategory === 'batting'
                        ? draft.allBattingCandidates.findIndex(
                            (c) => c.rowId === draft.battingRow?.rowId
                          )
                        : draft.allBowlingCandidates.findIndex(
                            (c) => c.rowId === draft.bowlingRow?.rowId
                          )
                    }
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      if (idx < 0) return;
                      if (draft.documentCategory === 'batting') {
                        const chosen = draft.allBattingCandidates[idx];
                        if (!chosen) return;
                        setDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                recognizedName: chosen.rawPlayerName || chosen.playerName,
                                battingRow: {
                                  ...chosen,
                                  playerId: player.id,
                                  playerName: player.name,
                                  teamId: prev.teamId,
                                },
                              }
                            : prev
                        );
                      } else {
                        const chosen = draft.allBowlingCandidates[idx];
                        if (!chosen) return;
                        setDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                recognizedName: chosen.rawPlayerName || chosen.playerName,
                                bowlingRow: {
                                  ...chosen,
                                  playerId: player.id,
                                  playerName: player.name,
                                  teamId: prev.teamId,
                                },
                              }
                            : prev
                        );
                      }
                    }}
                  >
                    <option value={-1}>— Choose matching player row —</option>
                    {draft.documentCategory === 'batting'
                      ? draft.allBattingCandidates.map((c, idx) => (
                          <option key={c.rowId} value={idx}>
                            {c.rawPlayerName || c.playerName} ({c.innings ?? '?'} Inn, {c.runs ?? '?'} Runs, {c.ballsFaced ?? '?'} Balls)
                          </option>
                        ))
                      : draft.allBowlingCandidates.map((c, idx) => (
                          <option key={c.rowId} value={idx}>
                            {c.rawPlayerName || c.playerName} ({c.innings ?? '?'} Inn, {c.overs ?? '?'} Ov, {c.wickets ?? '?'} Wkts)
                          </option>
                        ))}
                  </select>
                </label>
              )}

              <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-[var(--site-text)]">
                <input
                  type="checkbox"
                  checked={draft.identityConfirmed}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, identityConfirmed: e.target.checked } : prev
                    )
                  }
                  className="accent-emerald-500"
                />
                <span>
                  I confirm these extracted statistics belong strictly to <strong>{player.name}</strong> ({player.id})
                </span>
              </label>
            </div>
          )}

          {/* Editable Batting Stats Form */}
          {draft.documentCategory === 'batting' && draft.battingRow && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-2">
                {(
                  [
                    ['innings', 'Inns'],
                    ['runs', 'Runs'],
                    ['ballsFaced', 'Balls'],
                    ['count30', '30+'],
                    ['count50', '50+'],
                    ['count70', '70+'],
                    ['count100', '100+'],
                    ['final30', 'F30+'],
                    ['final50', 'F50+'],
                    ['final70', 'F70+'],
                    ['final100', 'F100+'],
                    ['ducks', 'Duck'],
                    ['notOuts', 'Not Out'],
                    ['strikeRatePdf', 'SR (Doc)'],
                  ] as [keyof PdfBattingRow, string][]
                ).map(([field, label]) => {
                  const val = draft.battingRow?.[field] as number | null;
                  const isMissing = val === null;
                  return (
                    <label key={field} className="space-y-1">
                      <span className="text-[10px] font-bold uppercase text-[var(--site-text-muted)] block text-center">
                        {label}
                      </span>
                      <input
                        type="number"
                        step={field === 'strikeRatePdf' ? '0.01' : '1'}
                        value={val ?? ''}
                        placeholder="—"
                        onChange={(e) => updateBatField(field, e.target.value)}
                        className={`${STAT_INPUT_CLASS} ${
                          isMissing ? 'border-amber-500/60 bg-amber-500/10' : ''
                        }`}
                      />
                    </label>
                  );
                })}
              </div>

              {draftBatPreview && (
                <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded bg-[var(--site-bg)] border border-[var(--site-border-subtle)] text-xs tabular-nums">
                  <span>Calc SR: <strong className="font-mono">{formatDecimal2(draftBatPreview.sr)}</strong></span>
                  <span>Season Points: <strong className="font-mono text-emerald-400">{formatPointsDisplay(draftBatPreview.points)}</strong></span>
                  <span>Season Rating: <strong className="font-mono text-[var(--site-accent-bright)]">{formatDecimal2(draftBatPreview.rating)}</strong></span>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded-[3px] ${
                      draftBatPreview.meetsMin
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                    }`}
                  >
                    {draftBatPreview.meetsMin
                      ? `Meets S-${draft.seasonNumber} Min (${draftBatPreview.minInn})`
                      : `Below S-${draft.seasonNumber} Min (${draftBatPreview.minInn})`}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Editable Bowling Stats Form */}
          {draft.documentCategory === 'bowling' && draft.bowlingRow && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-8 gap-2">
                {(
                  [
                    ['matches', 'Mat'],
                    ['innings', 'Inns'],
                    ['overs', 'Overs'],
                    ['ballsBowled', 'Balls'],
                    ['runsConceded', 'Runs'],
                    ['wickets', 'Wkts'],
                    ['maidens', 'Mdns'],
                    ['hatTricks', 'HT'],
                    ['dotBalls', 'Dots'],
                    ['wides', 'Wd'],
                    ['noBalls', 'NB'],
                    ['count3W', '3W'],
                    ['count4W', '4W'],
                    ['count5W', '5W'],
                    ['final3W', 'F3W'],
                    ['final4W', 'F4W'],
                    ['final5W', 'F5W'],
                    ['finalWickets', 'FWkt'],
                    ['economyPdf', 'Econ (Doc)'],
                  ] as [keyof PdfBowlingRow, string][]
                ).map(([field, label]) => {
                  const val = draft.bowlingRow?.[field] as number | null;
                  const isMissing = val === null;
                  return (
                    <label key={field} className="space-y-1">
                      <span className="text-[10px] font-bold uppercase text-[var(--site-text-muted)] block text-center">
                        {label}
                      </span>
                      <input
                        type="number"
                        step={field === 'overs' ? '0.1' : field === 'economyPdf' ? '0.01' : '1'}
                        value={val ?? ''}
                        placeholder="—"
                        onChange={(e) => updateBowlField(field, e.target.value)}
                        className={`${STAT_INPUT_CLASS} ${
                          isMissing ? 'border-amber-500/60 bg-amber-500/10' : ''
                        }`}
                      />
                    </label>
                  );
                })}
              </div>

              {draftBowlPreview && (
                <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded bg-[var(--site-bg)] border border-[var(--site-border-subtle)] text-xs tabular-nums">
                  <span>Calc Econ: <strong className="font-mono">{formatDecimal2(draftBowlPreview.econ)}</strong></span>
                  <span>
                    Season Points:{' '}
                    <strong className="font-mono text-emerald-400">
                      {draftBowlPreview.points !== null
                        ? formatPointsDisplay(draftBowlPreview.points)
                        : 'Rules unset'}
                    </strong>
                  </span>
                  <span>
                    Rating:{' '}
                    <strong className="font-mono text-[var(--site-accent-bright)]">
                      {draftBowlPreview.rating !== null ? formatDecimal2(draftBowlPreview.rating) : '—'}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Notes input */}
          <label className="block space-y-1">
            <span className="text-[10.5px] font-bold uppercase text-[var(--site-text-muted)]">
              Document Notes (Optional)
            </span>
            <input
              type="text"
              value={draft.notes}
              onChange={(e) => setDraft((prev) => (prev ? { ...prev, notes: e.target.value } : prev))}
              placeholder="e.g. Match vs Venom Strikers, official league scorecard..."
              className={`${SELECT_CLASS} w-full`}
            />
          </label>

          {/* Raw OCR/PDF text toggle */}
          {draft.rawTextPreview && (
            <div>
              <button
                type="button"
                onClick={() => setShowRawText((v) => !v)}
                className="text-[11px] font-semibold text-[var(--site-accent-bright)] hover:underline cursor-pointer"
              >
                {showRawText ? 'Hide Raw Extracted Text' : 'Show Raw Extracted Text'}
              </button>
              {showRawText && (
                <pre className="mt-1.5 p-2.5 rounded bg-black/50 border border-[var(--site-border-subtle)] text-[10.5px] text-zinc-300 max-h-36 overflow-auto whitespace-pre-wrap">
                  {draft.rawTextPreview}
                </pre>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setDuplicateInfo(null);
              }}
              className="px-4 py-2 text-xs font-semibold border border-[var(--site-border)] rounded-[4px] text-[var(--site-text-secondary)] hover:text-[var(--site-text)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={draft.documentCategory !== 'other' && !draft.identityConfirmed}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-[4px] bg-emerald-500 text-black hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Confirm &amp; Save
            </button>
          </div>
        </div>
      )}

      {/* INDIVIDUAL PLAYER DOCUMENT HISTORY */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--site-text-muted)]">
          Document History ({playerDocs.length})
        </div>

        {playerDocs.length === 0 ? (
          <div className="p-5 rounded-md border border-[var(--site-border-subtle)] bg-[var(--site-surface-alt)] text-center text-xs text-[var(--site-text-muted)]">
            No PDFs, photos, or documents uploaded for {player.name} yet.
          </div>
        ) : (
          <div className="space-y-2">
            {playerDocs.map(({ record, source }) => {
              const cat = record.documentCategory ?? record.pdfType;
              const teamName = teamMap.get(record.teamId)?.name ?? '—';
              const isImage = record.documentKind === 'image' && Boolean(record.previewDataUrl);
              const dateStr = new Date(record.uploadedAt).toLocaleDateString();

              return (
                <div
                  key={record.id}
                  className="p-3 rounded-md border border-[var(--site-border-subtle)] bg-[var(--site-surface-alt)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {isImage ? (
                      <img
                        src={record.previewDataUrl}
                        alt={record.fileName}
                        className="w-11 h-11 rounded object-cover border border-[var(--site-border)] shrink-0 cursor-pointer"
                        onClick={() => setViewingDoc(record)}
                      />
                    ) : (
                      <div className="w-11 h-11 rounded border border-[var(--site-border)] bg-[var(--site-bg)] flex items-center justify-center shrink-0 text-[var(--site-accent-bright)]">
                        {record.documentKind === 'image' ? (
                          <FileImage className="w-5 h-5" />
                        ) : (
                          <FileText className="w-5 h-5" />
                        )}
                      </div>
                    )}

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[var(--site-text)] truncate max-w-[220px]">
                          {record.fileName}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[9.5px] font-bold uppercase rounded-[3px] ${
                            cat === 'batting'
                              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/35'
                              : cat === 'bowling'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                                : 'bg-zinc-500/20 text-zinc-300 border border-zinc-500/35'
                          }`}
                        >
                          {cat}
                        </span>
                        <span className="px-1.5 py-0.5 text-[9.5px] font-bold uppercase rounded-[3px] bg-[var(--site-bg)] border border-[var(--site-border-subtle)] text-[var(--site-text-secondary)]">
                          {record.format} S-{record.seasonNumber}
                        </span>
                        <span className="px-1.5 py-0.5 text-[9.5px] font-semibold uppercase rounded-[3px] bg-[var(--site-bg)] text-[var(--site-text-muted)]">
                          {source === 'direct' ? 'Direct Upload' : 'Team PDF'}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[9.5px] font-bold uppercase rounded-[3px] ${
                            record.status === 'confirmed'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : record.status === 'edited'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {record.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--site-text-muted)]">
                        {teamName} · {dateStr} · {formatBytes(record.fileSize)}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--site-text-secondary)]">
                        {summarizeRecordStats(record, player.id)}
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewingDoc(record)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border border-[var(--site-border)] text-[var(--site-text-secondary)] hover:text-[var(--site-text)] cursor-pointer"
                      title="View document details"
                    >
                      <Eye className="w-3 h-3" />
                      View
                    </button>

                    {canEdit && source === 'direct' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEditExisting(record)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border border-[var(--site-border)] text-[var(--site-text-secondary)] hover:text-[var(--site-text)] cursor-pointer"
                          title="Edit extracted stats"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplaceTarget(record);
                            replaceInputRef.current?.click();
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border border-[var(--site-border)] text-[var(--site-text-secondary)] hover:text-[var(--site-text)] cursor-pointer"
                          title="Replace uploaded file"
                        >
                          <Upload className="w-3 h-3" />
                          Replace
                        </button>
                        {cat !== 'other' && (
                          <button
                            type="button"
                            onClick={() => void handleReprocessStored(record)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border border-[var(--site-border)] text-[var(--site-accent-bright)] hover:bg-[var(--site-accent-soft)] cursor-pointer"
                            title="Reprocess document with PDF/OCR reader"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Reprocess
                          </button>
                        )}
                        {confirmDeleteId === record.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(record)}
                              className="px-2 py-1 text-[11px] font-bold rounded-[4px] bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-[11px] font-semibold rounded-[4px] border border-[var(--site-border)] text-[var(--site-text-muted)] cursor-pointer"
                            >
                              No
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(record.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border border-rose-500/35 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            title="Delete document and only its stats"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Document Viewer Lightbox */}
      {viewingDoc && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => setViewingDoc(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="theme-card w-full max-w-2xl max-h-[88vh] overflow-y-auto p-4 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--site-border)] pb-3">
              <div>
                <h4 className="font-bold text-base text-[var(--site-text)]">{viewingDoc.fileName}</h4>
                <p className="text-xs text-[var(--site-text-muted)] mt-0.5">
                  Linked to {player.name} ({player.id}) · {viewingDoc.format} S-{viewingDoc.seasonNumber} ·{' '}
                  {teamMap.get(viewingDoc.teamId)?.name ?? '—'} · {new Date(viewingDoc.uploadedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingDoc(null)}
                className="p-1.5 rounded border border-[var(--site-border)] text-[var(--site-text-muted)] hover:text-[var(--site-text)] cursor-pointer"
                aria-label="Close document preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {viewingDoc.previewDataUrl && (
              <div className="rounded border border-[var(--site-border)] bg-black/60 p-2 flex justify-center">
                <img
                  src={viewingDoc.previewDataUrl}
                  alt={viewingDoc.fileName}
                  className="max-h-[50vh] object-contain rounded"
                />
              </div>
            )}

            <div className="text-xs space-y-2">
              <div className="font-bold uppercase tracking-wider text-[var(--site-accent-bright)]">
                Extracted Statistics Summary
              </div>
              <div className="p-3 rounded bg-[var(--site-surface-alt)] border border-[var(--site-border-subtle)] font-mono text-[var(--site-text)]">
                {summarizeRecordStats(viewingDoc, player.id)}
              </div>
              {viewingDoc.notes && (
                <div className="text-[var(--site-text-secondary)]">
                  <strong>Notes:</strong> {viewingDoc.notes}
                </div>
              )}
              {viewingDoc.extractedRawText && (
                <pre className="p-2.5 rounded bg-black/50 border border-[var(--site-border-subtle)] text-[10.5px] text-zinc-300 max-h-40 overflow-auto whitespace-pre-wrap">
                  {viewingDoc.extractedRawText}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

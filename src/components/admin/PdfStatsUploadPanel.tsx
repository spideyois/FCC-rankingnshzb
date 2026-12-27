import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { generateId } from '../../storage/fccStorage';
import {
  arrayBufferToBase64,
  base64ToUint8Array,
  extractStatsFromPdfBytes,
} from '../../engine/pdfExtractor';
import {
  applyPdfImportToDatabase,
  computePdfFileHash,
  deletePdfImportFromDatabase,
  findDuplicatePdfImport,
  matchPlayerByName,
} from '../../engine/pdfImportManager';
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
} from '../../engine/playerRankingEngine';
import { FCCDatabase, TournamentFormat } from '../../types/fcc';
import {
  PdfBattingRow,
  PdfBowlingRow,
  PdfExtractionMethod,
  PdfImportRecord,
  PdfStatType,
} from '../../types/players';

interface PdfStatsUploadPanelProps {
  db: FCCDatabase;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

interface PreviewDraft {
  replaceImportId?: string;
  fileName: string;
  fileSize: number;
  fileHash: string;
  seasonNumber: number;
  format: TournamentFormat;
  teamId: string;
  pdfType: PdfStatType;
  extractionMethod: PdfExtractionMethod;
  detectedColumns: string[];
  warnings: string[];
  rawTextPreview: string;
  storedPdfBase64?: string;
  battingRows: (PdfBattingRow & { included: boolean })[];
  bowlingRows: (PdfBowlingRow & { included: boolean })[];
}

const INPUT_CLASS =
  'h-9 px-2.5 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded focus:outline-none focus:ring-2 focus:ring-[#D4AF37]';

const CELL_INPUT_CLASS =
  'w-14 h-7 px-1 text-center text-xs bg-[#0B0B0D] text-white border border-[#3D3214] rounded font-mono focus:outline-none focus:ring-1 focus:ring-[#D4AF37]';

const MAX_STORED_PDF_BYTES = 350_000;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseNullableInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function PdfStatsUploadPanel({
  db,
  onUpdateDb,
  onSuccess,
  onError,
}: PdfStatsUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const reprocessInputRef = useRef<HTMLInputElement | null>(null);

  const [format, setFormat] = useState<TournamentFormat>('BIG');
  const [seasonNumber, setSeasonNumber] = useState<number>(1);
  const [pdfType, setPdfType] = useState<PdfStatType>('batting');
  const [teamId, setTeamId] = useState<string>(db.teams[0]?.id ?? '');
  const [forceOcr, setForceOcr] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [draft, setDraft] = useState<PreviewDraft | null>(null);
  const [duplicateAlert, setDuplicateAlert] = useState<PdfImportRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [reprocessTarget, setReprocessTarget] = useState<PdfImportRecord | null>(null);
  const [showRawText, setShowRawText] = useState(false);

  const battingRules = useMemo(() => getEffectiveBattingRules(db), [db]);
  const bowlingRules = useMemo(() => getEffectiveBowlingRules(db), [db]);
  const players = db.players ?? [];
  const pdfImports = useMemo(
    () => [...(db.pdfImports ?? [])].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    [db.pdfImports]
  );

  const seasonOptions = useMemo(() => {
    const unified = getUnifiedSeasonsForFormat(db, format).map((s) => s.seasonNumber);
    const maxS = Math.max(8, ...unified, seasonNumber);
    const set = new Set<number>();
    for (let i = 1; i <= maxS; i++) set.add(i);
    return Array.from(set).sort((a, b) => a - b);
  }, [db, format, seasonNumber]);

  const teamMap = useMemo(() => new Map(db.teams.map((t) => [t.id, t])), [db.teams]);

  const processPdfFile = async (
    file: File,
    opts?: {
      overrideMeta?: PdfImportRecord;
      forceOcrOverride?: boolean;
    }
  ) => {
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      onError('Please upload a valid .pdf file.');
      return;
    }
    const targetFormat = opts?.overrideMeta?.format ?? format;
    const targetSeason = opts?.overrideMeta?.seasonNumber ?? seasonNumber;
    const targetType = opts?.overrideMeta?.pdfType ?? pdfType;
    const targetTeamId = opts?.overrideMeta?.teamId ?? teamId;

    if (!targetTeamId) {
      onError('Please select a Team before uploading a PDF.');
      return;
    }

    setIsProcessing(true);
    setProgressText('Reading PDF file…');
    setProgressPct(5);
    setDuplicateAlert(null);

    try {
      const arrayBuf = await file.arrayBuffer();
      const fileHash = await computePdfFileHash(arrayBuf);

      // Warn & guard against accidental duplicate uploads
      if (!opts?.overrideMeta) {
        const dup = findDuplicatePdfImport(db, fileHash, targetType, targetSeason, targetFormat);
        if (dup) {
          setDuplicateAlert(dup);
        }
      }

      const bytes = new Uint8Array(arrayBuf);
      const extraction = await extractStatsFromPdfBytes(
        bytes,
        targetType,
        players,
        targetTeamId,
        {
          forceOcr: opts?.forceOcrOverride ?? forceOcr,
          onProgress: (text, pct) => {
            setProgressText(text);
            setProgressPct(pct);
          },
        }
      );

      const storedPdfBase64 =
        arrayBuf.byteLength <= MAX_STORED_PDF_BYTES
          ? arrayBufferToBase64(arrayBuf)
          : undefined;

      setDraft({
        replaceImportId: opts?.overrideMeta?.id,
        fileName: file.name,
        fileSize: file.size,
        fileHash,
        seasonNumber: targetSeason,
        format: targetFormat,
        teamId: targetTeamId,
        pdfType: targetType,
        extractionMethod: extraction.extractionMethod,
        detectedColumns: extraction.detectedColumns,
        warnings: extraction.warnings,
        rawTextPreview: extraction.rawTextPreview,
        storedPdfBase64,
        battingRows: extraction.battingRows.map((r) => ({ ...r, included: true })),
        bowlingRows: extraction.bowlingRows.map((r) => ({ ...r, included: true })),
      });
      setShowRawText(false);
    } catch (err) {
      console.error('PDF extraction failed:', err);
      onError(
        err instanceof Error
          ? `Failed to read PDF: ${err.message}`
          : 'Failed to read PDF file. Please verify it is not password-protected or corrupted.'
      );
    } finally {
      setIsProcessing(false);
      setProgressText('');
      setProgressPct(0);
    }
  };

  const handleReprocessSaved = async (rec: PdfImportRecord) => {
    if (!rec.storedPdfBase64) {
      setReprocessTarget(rec);
      reprocessInputRef.current?.click();
      return;
    }

    setIsProcessing(true);
    setProgressText(`Reprocessing ${rec.fileName}…`);
    setProgressPct(10);
    try {
      const bytes = base64ToUint8Array(rec.storedPdfBase64);
      const extraction = await extractStatsFromPdfBytes(
        bytes,
        rec.pdfType,
        players,
        rec.teamId,
        {
          forceOcr: false,
          onProgress: (text, pct) => {
            setProgressText(text);
            setProgressPct(pct);
          },
        }
      );

      setDraft({
        replaceImportId: rec.id,
        fileName: rec.fileName,
        fileSize: rec.fileSize,
        fileHash: rec.fileHash,
        seasonNumber: rec.seasonNumber,
        format: rec.format,
        teamId: rec.teamId,
        pdfType: rec.pdfType,
        extractionMethod: extraction.extractionMethod,
        detectedColumns: extraction.detectedColumns,
        warnings: extraction.warnings,
        rawTextPreview: extraction.rawTextPreview,
        storedPdfBase64: rec.storedPdfBase64,
        battingRows: extraction.battingRows.map((r) => ({ ...r, included: true })),
        bowlingRows: extraction.bowlingRows.map((r) => ({ ...r, included: true })),
      });
    } catch (err) {
      onError(err instanceof Error ? `Reprocess failed: ${err.message}` : 'Reprocess failed.');
    } finally {
      setIsProcessing(false);
      setProgressText('');
      setProgressPct(0);
    }
  };

  const handleEditExistingImport = (rec: PdfImportRecord) => {
    setDuplicateAlert(null);
    setDraft({
      replaceImportId: rec.id,
      fileName: rec.fileName,
      fileSize: rec.fileSize,
      fileHash: rec.fileHash,
      seasonNumber: rec.seasonNumber,
      format: rec.format,
      teamId: rec.teamId,
      pdfType: rec.pdfType,
      extractionMethod: rec.extractionMethod,
      detectedColumns: rec.detectedColumns,
      warnings: rec.warnings,
      rawTextPreview: '',
      storedPdfBase64: rec.storedPdfBase64,
      battingRows: (rec.battingRows ?? []).map((r) => ({ ...r, included: true })),
      bowlingRows: (rec.bowlingRows ?? []).map((r) => ({ ...r, included: true })),
    });
  };

  const updateBattingRow = (
    rowId: string,
    patch: Partial<PdfBattingRow & { included: boolean }>
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        battingRows: prev.battingRows.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)),
      };
    });
  };

  const updateBowlingRow = (
    rowId: string,
    patch: Partial<PdfBowlingRow & { included: boolean }>
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        bowlingRows: prev.bowlingRows.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)),
      };
    });
  };

  const handleAddEmptyRow = () => {
    if (!draft) return;
    if (draft.pdfType === 'batting') {
      setDraft({
        ...draft,
        battingRows: [
          ...draft.battingRows,
          {
            rowId: generateId('pbr'),
            playerId: null,
            playerName: '',
            rawPlayerName: '',
            teamId: draft.teamId,
            innings: 0,
            runs: 0,
            count30: 0,
            count50: 0,
            count70: 0,
            count100: 0,
            final30: 0,
            final50: 0,
            final70: 0,
            final100: 0,
            ducks: 0,
            notOuts: 0,
            ballsFaced: 0,
            strikeRatePdf: null,
            warnings: ['Added manually in preview'],
            included: true,
          },
        ],
      });
    } else {
      setDraft({
        ...draft,
        bowlingRows: [
          ...draft.bowlingRows,
          {
            rowId: generateId('pwr'),
            playerId: null,
            playerName: '',
            rawPlayerName: '',
            teamId: draft.teamId,
            matches: 0,
            innings: 0,
            overs: 0,
            ballsBowled: 0,
            runsConceded: 0,
            wickets: 0,
            maidens: 0,
            dotBalls: 0,
            wides: 0,
            noBalls: 0,
            count3W: 0,
            count4W: 0,
            count5W: 0,
            final3W: 0,
            final4W: 0,
            final5W: 0,
            hatTricks: 0,
            finalWickets: 0,
            economyPdf: null,
            warnings: ['Added manually in preview'],
            included: true,
          },
        ],
      });
    }
  };

  const handleConfirmAndSave = () => {
    if (!draft) return;

    const nowIso = new Date().toISOString();

    if (draft.pdfType === 'batting') {
      const selected = draft.battingRows.filter((r) => r.included && r.playerName.trim() !== '');
      if (selected.length === 0) {
        onError('Select at least one player row with a valid name before saving.');
        return;
      }

      const record: PdfImportRecord = {
        id: draft.replaceImportId ?? generateId('pdf'),
        fileName: draft.fileName,
        fileSize: draft.fileSize,
        fileHash: draft.fileHash,
        seasonNumber: draft.seasonNumber,
        format: draft.format,
        teamId: draft.teamId,
        pdfType: 'batting',
        extractionMethod: draft.extractionMethod,
        status: draft.replaceImportId ? 'edited' : 'confirmed',
        uploadedAt: nowIso,
        updatedAt: nowIso,
        detectedColumns: draft.detectedColumns,
        warnings: draft.warnings,
        storedPdfBase64: draft.storedPdfBase64,
        battingRows: selected.map(({ included: _inc, ...rest }) => ({
          ...rest,
          playerName: rest.playerName.trim(),
          teamId: rest.teamId || draft.teamId,
        })),
      };

      const { nextDb, newPlayersCreated } = applyPdfImportToDatabase(
        db,
        record,
        draft.replaceImportId
      );
      onUpdateDb(nextDb);
      setDraft(null);
      setDuplicateAlert(null);
      onSuccess(
        `Saved ${selected.length} batting player record${selected.length > 1 ? 's' : ''} from "${record.fileName}" into S-${record.seasonNumber} (${record.format}).` +
          (newPlayersCreated > 0 ? ` Registered ${newPlayersCreated} new player${newPlayersCreated > 1 ? 's' : ''}.` : '') +
          ' Rankings recalculated automatically.'
      );
    } else {
      const selected = draft.bowlingRows.filter((r) => r.included && r.playerName.trim() !== '');
      if (selected.length === 0) {
        onError('Select at least one bowler row with a valid name before saving.');
        return;
      }

      const record: PdfImportRecord = {
        id: draft.replaceImportId ?? generateId('pdf'),
        fileName: draft.fileName,
        fileSize: draft.fileSize,
        fileHash: draft.fileHash,
        seasonNumber: draft.seasonNumber,
        format: draft.format,
        teamId: draft.teamId,
        pdfType: 'bowling',
        extractionMethod: draft.extractionMethod,
        status: draft.replaceImportId ? 'edited' : 'confirmed',
        uploadedAt: nowIso,
        updatedAt: nowIso,
        detectedColumns: draft.detectedColumns,
        warnings: draft.warnings,
        storedPdfBase64: draft.storedPdfBase64,
        bowlingRows: selected.map(({ included: _inc, ...rest }) => ({
          ...rest,
          playerName: rest.playerName.trim(),
          teamId: rest.teamId || draft.teamId,
          ballsBowled:
            rest.ballsBowled !== null && rest.ballsBowled > 0
              ? rest.ballsBowled
              : rest.overs !== null
                ? oversToBalls(rest.overs)
                : 0,
        })),
      };

      const { nextDb, newPlayersCreated } = applyPdfImportToDatabase(
        db,
        record,
        draft.replaceImportId
      );
      onUpdateDb(nextDb);
      setDraft(null);
      setDuplicateAlert(null);
      onSuccess(
        `Saved ${selected.length} bowling player record${selected.length > 1 ? 's' : ''} from "${record.fileName}" into S-${record.seasonNumber} (${record.format}).` +
          (newPlayersCreated > 0 ? ` Registered ${newPlayersCreated} new player${newPlayersCreated > 1 ? 's' : ''}.` : '') +
          ' Rankings recalculated automatically.'
      );
    }
  };

  const handleDeleteImport = (rec: PdfImportRecord) => {
    const nextDb = deletePdfImportFromDatabase(db, rec.id);
    onUpdateDb(nextDb);
    setConfirmDeleteId(null);
    if (draft?.replaceImportId === rec.id) setDraft(null);
    onSuccess(
      `Deleted "${rec.fileName}" and safely removed only its imported statistics. Other PDFs and manual records are preserved.`
    );
  };

  const draftMinInnings = draft ? getMinInningsForSeason(draft.seasonNumber) : getMinInningsForSeason(seasonNumber);

  return (
    <div className="space-y-6">
      {/* Hidden input for re-uploading a PDF when bytes weren't stored offline */}
      <input
        ref={reprocessInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && reprocessTarget) {
            void processPdfFile(f, { overrideMeta: reprocessTarget });
          }
          setReprocessTarget(null);
          e.target.value = '';
        }}
      />

      {/* 1. Upload Configuration Card */}
      <div className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#F0D27A] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#D4AF37]" />
              PDF Statistics Upload
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Upload digital or scanned Batting/Bowling PDFs. Headings are detected automatically regardless of column order, with OCR fallback for scanned tables.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#1B160D] border border-[#5C4A1E] text-[#F5D76E]">
            Season Min Innings: S1=3 · S2–S7=5 · S8+=10
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
              Season
            </label>
            <select
              value={seasonNumber}
              onChange={(e) => setSeasonNumber(Number(e.target.value))}
              className={`w-full ${INPUT_CLASS}`}
            >
              {seasonOptions.map((sn) => (
                <option key={sn} value={sn} className="bg-[#0B0B0D] text-white">
                  Season-{sn} (Min {getMinInningsForSeason(sn)} Inn)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
              Format
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['BIG', 'MINI'] as TournamentFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`h-9 rounded text-xs font-bold border transition-colors cursor-pointer ${
                    format === fmt
                      ? fmt === 'BIG'
                        ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                        : 'bg-[#B91C3C] border-[#DC2646] text-white'
                      : 'bg-[#0B0B0D] border-[#3D3214] text-zinc-400 hover:text-white'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
              PDF Type
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['batting', 'bowling'] as PdfStatType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPdfType(t)}
                  className={`h-9 rounded text-xs font-bold border capitalize transition-colors cursor-pointer ${
                    pdfType === t
                      ? 'bg-[#D4AF37] border-[#F5D76E] text-black'
                      : 'bg-[#0B0B0D] border-[#3D3214] text-zinc-400 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
              Team
            </label>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className={`w-full ${INPUT_CLASS}`}
            >
              {db.teams.length === 0 ? (
                <option value="">No teams registered</option>
              ) : (
                db.teams.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#0B0B0D] text-white">
                    {t.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Drag & Drop PDF Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void processPdfFile(f);
          }}
          className={`border-2 border-dashed rounded-lg p-6 sm:p-8 text-center transition-colors ${
            isDragging
              ? 'border-[#F5D76E] bg-[#1D1709]'
              : 'border-[#4A3B17] bg-[#0B0B0D]/80 hover:border-[#D4AF37]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void processPdfFile(f);
              e.target.value = '';
            }}
          />

          {isProcessing ? (
            <div className="space-y-3 max-w-md mx-auto">
              <Loader2 className="w-8 h-8 text-[#F5D76E] animate-spin mx-auto" />
              <div className="text-sm font-semibold text-white">{progressText}</div>
              <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#D4AF37] to-[#F5D76E] transition-all duration-300"
                  style={{ width: `${Math.max(8, progressPct)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <Upload className="w-8 h-8 text-[#D4AF37] mx-auto" />
              <div>
                <div className="text-sm font-bold text-white">
                  Drop your {pdfType === 'batting' ? 'Batting' : 'Bowling'} PDF here, or click to browse
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">
                  Example supported format: <span className="text-[#F5D76E]">FPL Season-1: Mighty Avengers (Batting).pdf</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-5 py-2 text-xs font-bold uppercase tracking-wider rounded bg-[#D4AF37] text-black hover:bg-[#F5D76E] cursor-pointer"
                >
                  Choose PDF File
                </button>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={forceOcr}
                    onChange={(e) => setForceOcr(e.target.checked)}
                    className="rounded border-[#5C4A1E] bg-[#0B0B0D] accent-[#D4AF37]"
                  />
                  Force OCR (for scanned/image PDFs)
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Duplicate Warning Banner */}
        {duplicateAlert && (
          <div className="p-4 rounded-md border border-amber-500/50 bg-amber-500/10 flex flex-wrap items-start justify-between gap-3 text-xs text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-300">Duplicate PDF Detected:</strong>{' '}
                This exact file matches <strong>{duplicateAlert.fileName}</strong> already imported on{' '}
                {new Date(duplicateAlert.uploadedAt).toLocaleString()} for S-{duplicateAlert.seasonNumber} ({duplicateAlert.format}, {teamMap.get(duplicateAlert.teamId)?.name ?? 'Team'}).
                Importing again without replacing will double-count those stats.
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => (prev ? { ...prev, replaceImportId: duplicateAlert.id } : prev))
              }
              className="px-3 py-1.5 rounded bg-amber-500 text-black font-bold text-[11px] hover:bg-amber-400 whitespace-nowrap cursor-pointer"
            >
              Replace Existing Import Instead
            </button>
          </div>
        )}
      </div>

      {/* 2. Editable Preview Table (Shown Before Saving) */}
      {draft && (
        <div className="border border-[#D4AF37]/60 rounded-lg bg-[#0E0D0A] overflow-hidden">
          <div className="p-4 sm:p-5 bg-[#191408] border-b border-[#3D3214] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm sm:text-base font-bold text-[#F5D76E]">
                  Preview Extracted Data — {draft.fileName}
                </h4>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-blue-950 border border-blue-700 text-blue-200">
                  {draft.extractionMethod === 'pdf_text'
                    ? 'PDF Text Layer'
                    : draft.extractionMethod === 'ocr'
                      ? 'OCR Extracted'
                      : 'PDF + OCR Fallback'}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-[#29200C] border border-[#D4AF37]/50 text-[#F5D76E]">
                  S-{draft.seasonNumber} · {draft.format} · {draft.pdfType} · {teamMap.get(draft.teamId)?.name ?? 'Team'}
                </span>
                {draft.replaceImportId && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-500/20 border border-amber-500/50 text-amber-300">
                    Replacing Previous Import
                  </span>
                )}
              </div>
              <div className="text-[11px] text-zinc-400">
                Detected columns:{' '}
                <span className="text-zinc-200">
                  {draft.detectedColumns.length > 0 ? draft.detectedColumns.join(', ') : 'None detected'}
                </span>
                {' · '}Eligibility threshold: <strong className="text-white">{draftMinInnings} innings</strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddEmptyRow}
                className="px-3 py-1.5 text-xs font-semibold rounded border border-[#5C4A1E] text-[#F5D76E] hover:bg-[#221B0E] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Row
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setDuplicateAlert(null);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded border border-zinc-700 text-zinc-300 hover:bg-zinc-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Discard
              </button>
              <button
                type="button"
                onClick={handleConfirmAndSave}
                className="px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded bg-emerald-600 text-white hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Confirm &amp; Save
              </button>
            </div>
          </div>

          {/* Warnings */}
          {draft.warnings.length > 0 && (
            <div className="px-4 py-2.5 bg-amber-950/35 border-b border-amber-700/40 space-y-1 text-xs text-amber-200">
              {draft.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Editable Preview Table */}
          <div className="overflow-x-auto">
            {draft.pdfType === 'batting' ? (
              <table className="w-full text-xs text-left min-w-[1280px] tabular-nums">
                <thead>
                  <tr className="bg-[#15130E] text-[#D4AF37] border-b border-[#3D3214] text-[10.5px] uppercase">
                    <th className="py-2 px-2 text-center w-8">Use</th>
                    <th className="py-2 px-2 min-w-[180px]">Player Name / FCC ID</th>
                    <th className="py-2 px-1 text-center">Inns</th>
                    <th className="py-2 px-1 text-center">Runs</th>
                    <th className="py-2 px-1 text-center">30+</th>
                    <th className="py-2 px-1 text-center">50+</th>
                    <th className="py-2 px-1 text-center">70+</th>
                    <th className="py-2 px-1 text-center">100+</th>
                    <th className="py-2 px-1 text-center">F30+</th>
                    <th className="py-2 px-1 text-center">F50+</th>
                    <th className="py-2 px-1 text-center">F70+</th>
                    <th className="py-2 px-1 text-center">F100+</th>
                    <th className="py-2 px-1 text-center">Duck</th>
                    <th className="py-2 px-1 text-center">NO</th>
                    <th className="py-2 px-1 text-center">Balls</th>
                    <th className="py-2 px-1 text-center">SR</th>
                    <th className="py-2 px-2 text-right">Calc Pts</th>
                    <th className="py-2 px-2 text-center">Eligibility</th>
                    <th className="py-2 px-2 text-center w-9">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#251F11]">
                  {draft.battingRows.map((row) => {
                    const matched = row.playerId
                      ? players.find((p) => p.id === row.playerId)
                      : matchPlayerByName(row.playerName, players);
                    const calcEntry = {
                      id: 'preview',
                      playerId: row.playerId ?? 'preview',
                      seasonNumber: draft.seasonNumber,
                      format: draft.format,
                      teamId: draft.teamId,
                      innings: row.innings ?? 0,
                      runs: row.runs ?? 0,
                      count30: row.count30 ?? 0,
                      count50: row.count50 ?? 0,
                      count70: row.count70 ?? 0,
                      count100: row.count100 ?? 0,
                      final30: row.final30 ?? 0,
                      final50: row.final50 ?? 0,
                      final70: row.final70 ?? 0,
                      final100: row.final100 ?? 0,
                      ducks: row.ducks ?? 0,
                      notOuts: row.notOuts ?? 0,
                      ballsFaced: row.ballsFaced ?? 0,
                      updatedAt: '',
                    };
                    const bd = calculateBattingEntryBreakdown(
                      calcEntry,
                      battingRules,
                      teamMap.get(draft.teamId)?.name ?? ''
                    );
                    const isElig = calcEntry.innings >= draftMinInnings;
                    const srCalc =
                      calcEntry.ballsFaced > 0
                        ? calculateStrikeRate(calcEntry.runs, calcEntry.ballsFaced)
                        : 0;

                    return (
                      <tr
                        key={row.rowId}
                        className={`${row.included ? 'bg-[#0E0D0A]' : 'opacity-45 bg-zinc-950'}`}
                      >
                        <td className="py-2 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={row.included}
                            onChange={(e) => updateBattingRow(row.rowId, { included: e.target.checked })}
                            className="accent-[#D4AF37]"
                          />
                        </td>
                        <td className="py-2 px-2 space-y-1">
                          <input
                            type="text"
                            value={row.playerName}
                            onChange={(e) =>
                              updateBattingRow(row.rowId, {
                                playerName: e.target.value,
                                playerId: matchPlayerByName(e.target.value, players)?.id ?? null,
                              })
                            }
                            className="w-full h-7 px-2 text-xs bg-[#0B0B0D] text-white border border-[#3D3214] rounded font-semibold"
                          />
                          <div className="flex items-center gap-1.5">
                            <select
                              value={row.playerId ?? '__NEW__'}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === '__NEW__') {
                                  updateBattingRow(row.rowId, { playerId: null });
                                } else {
                                  const found = players.find((p) => p.id === val);
                                  updateBattingRow(row.rowId, {
                                    playerId: val,
                                    playerName: found?.name ?? row.playerName,
                                  });
                                }
                              }}
                              className="h-6 text-[10px] bg-[#14110B] text-zinc-300 border border-[#3D3214] rounded px-1 max-w-[160px]"
                            >
                              <option value="__NEW__">New Player (Auto-create)</option>
                              {players.map((p) => (
                                <option key={p.id} value={p.id}>
                                  Link: {p.name}
                                </option>
                              ))}
                            </select>
                            {matched ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <span className="text-[10px] text-amber-400 font-semibold">New</span>
                            )}
                          </div>
                          {row.warnings.length > 0 && (
                            <div className="text-[10px] text-amber-300 leading-tight">
                              {row.warnings.join(' · ')}
                            </div>
                          )}
                        </td>
                        {(
                          [
                            'innings',
                            'runs',
                            'count30',
                            'count50',
                            'count70',
                            'count100',
                            'final30',
                            'final50',
                            'final70',
                            'final100',
                            'ducks',
                            'notOuts',
                            'ballsFaced',
                          ] as const
                        ).map((field) => {
                          const val = row[field];
                          return (
                            <td key={field} className="py-2 px-1 text-center">
                              <input
                                type="number"
                                min={0}
                                placeholder="—"
                                value={val ?? ''}
                                onChange={(e) =>
                                  updateBattingRow(row.rowId, {
                                    [field]: parseNullableInput(e.target.value),
                                  })
                                }
                                className={`${CELL_INPUT_CLASS} ${
                                  val === null ? 'border-amber-500/70 bg-amber-950/30' : ''
                                }`}
                              />
                            </td>
                          );
                        })}
                        <td className="py-2 px-1 text-center font-mono text-[11px] text-zinc-300">
                          <div>{row.strikeRatePdf !== null ? formatDecimal2(row.strikeRatePdf) : formatDecimal2(srCalc)}</div>
                          {row.strikeRatePdf !== null && Math.abs(row.strikeRatePdf - srCalc) > 1.5 && (
                            <div className="text-[9.5px] text-amber-400">calc {formatDecimal2(srCalc)}</div>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold text-[#F5D76E]">
                          {formatPointsDisplay(bd.totalPoints)}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                              isElig
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                            }`}
                          >
                            {isElig ? 'Eligible' : `${calcEntry.innings}/${draftMinInnings}`}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      battingRows: prev.battingRows.filter((r) => r.rowId !== row.rowId),
                                    }
                                  : prev
                              )
                            }
                            className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                            aria-label="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs text-left min-w-[1380px] tabular-nums">
                <thead>
                  <tr className="bg-[#15130E] text-[#D4AF37] border-b border-[#3D3214] text-[10.5px] uppercase">
                    <th className="py-2 px-2 text-center w-8">Use</th>
                    <th className="py-2 px-2 min-w-[180px]">Bowler Name / FCC ID</th>
                    <th className="py-2 px-1 text-center">Mat</th>
                    <th className="py-2 px-1 text-center">Inns</th>
                    <th className="py-2 px-1 text-center">Overs</th>
                    <th className="py-2 px-1 text-center">Balls</th>
                    <th className="py-2 px-1 text-center">Runs</th>
                    <th className="py-2 px-1 text-center">Wkts</th>
                    <th className="py-2 px-1 text-center">Mdns</th>
                    <th className="py-2 px-1 text-center">HT</th>
                    <th className="py-2 px-1 text-center">Dots</th>
                    <th className="py-2 px-1 text-center">Wd</th>
                    <th className="py-2 px-1 text-center">NB</th>
                    <th className="py-2 px-1 text-center">3W</th>
                    <th className="py-2 px-1 text-center">4W</th>
                    <th className="py-2 px-1 text-center">5W</th>
                    <th className="py-2 px-1 text-center">F3W</th>
                    <th className="py-2 px-1 text-center">F4W</th>
                    <th className="py-2 px-1 text-center">F5W</th>
                    <th className="py-2 px-1 text-center">FWkt</th>
                    <th className="py-2 px-1 text-center">Econ</th>
                    <th className="py-2 px-2 text-right">Calc Pts</th>
                    <th className="py-2 px-2 text-center">Eligibility</th>
                    <th className="py-2 px-2 text-center w-9">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#251F11]">
                  {draft.bowlingRows.map((row) => {
                    const matched = row.playerId
                      ? players.find((p) => p.id === row.playerId)
                      : matchPlayerByName(row.playerName, players);
                    const balls =
                      row.ballsBowled !== null && row.ballsBowled > 0
                        ? row.ballsBowled
                        : row.overs !== null
                          ? oversToBalls(row.overs)
                          : 0;
                    const calcEntry = {
                      id: 'preview',
                      playerId: row.playerId ?? 'preview',
                      seasonNumber: draft.seasonNumber,
                      format: draft.format,
                      teamId: draft.teamId,
                      matches: row.matches ?? 0,
                      innings: row.innings ?? 0,
                      overs: row.overs ?? 0,
                      ballsBowled: balls,
                      runsConceded: row.runsConceded ?? 0,
                      wickets: row.wickets ?? 0,
                      maidens: row.maidens ?? 0,
                      dotBalls: row.dotBalls ?? 0,
                      wides: row.wides ?? 0,
                      noBalls: row.noBalls ?? 0,
                      count3W: row.count3W ?? 0,
                      count4W: row.count4W ?? 0,
                      count5W: row.count5W ?? 0,
                      final3W: row.final3W ?? 0,
                      final4W: row.final4W ?? 0,
                      final5W: row.final5W ?? 0,
                      hatTricks: row.hatTricks ?? 0,
                      finalWickets: row.finalWickets ?? 0,
                      updatedAt: '',
                    };
                    const pts = calculateBowlingEntryPoints(calcEntry, bowlingRules);
                    const isElig = calcEntry.innings >= draftMinInnings;
                    const econCalc = balls > 0 ? calculateEconomyRate(calcEntry.runsConceded, balls) : 0;

                    return (
                      <tr
                        key={row.rowId}
                        className={`${row.included ? 'bg-[#0E0D0A]' : 'opacity-45 bg-zinc-950'}`}
                      >
                        <td className="py-2 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={row.included}
                            onChange={(e) => updateBowlingRow(row.rowId, { included: e.target.checked })}
                            className="accent-[#D4AF37]"
                          />
                        </td>
                        <td className="py-2 px-2 space-y-1">
                          <input
                            type="text"
                            value={row.playerName}
                            onChange={(e) =>
                              updateBowlingRow(row.rowId, {
                                playerName: e.target.value,
                                playerId: matchPlayerByName(e.target.value, players)?.id ?? null,
                              })
                            }
                            className="w-full h-7 px-2 text-xs bg-[#0B0B0D] text-white border border-[#3D3214] rounded font-semibold"
                          />
                          <div className="flex items-center gap-1.5">
                            <select
                              value={row.playerId ?? '__NEW__'}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === '__NEW__') {
                                  updateBowlingRow(row.rowId, { playerId: null });
                                } else {
                                  const found = players.find((p) => p.id === val);
                                  updateBowlingRow(row.rowId, {
                                    playerId: val,
                                    playerName: found?.name ?? row.playerName,
                                  });
                                }
                              }}
                              className="h-6 text-[10px] bg-[#14110B] text-zinc-300 border border-[#3D3214] rounded px-1 max-w-[160px]"
                            >
                              <option value="__NEW__">New Player (Auto-create)</option>
                              {players.map((p) => (
                                <option key={p.id} value={p.id}>
                                  Link: {p.name}
                                </option>
                              ))}
                            </select>
                            {matched ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <span className="text-[10px] text-amber-400 font-semibold">New</span>
                            )}
                          </div>
                          {row.warnings.length > 0 && (
                            <div className="text-[10px] text-amber-300 leading-tight">
                              {row.warnings.join(' · ')}
                            </div>
                          )}
                        </td>
                        {(
                          [
                            'matches',
                            'innings',
                            'overs',
                            'ballsBowled',
                            'runsConceded',
                            'wickets',
                            'maidens',
                            'hatTricks',
                            'dotBalls',
                            'wides',
                            'noBalls',
                            'count3W',
                            'count4W',
                            'count5W',
                            'final3W',
                            'final4W',
                            'final5W',
                            'finalWickets',
                          ] as const
                        ).map((field) => {
                          const val = row[field];
                          return (
                            <td key={field} className="py-2 px-1 text-center">
                              <input
                                type="number"
                                step={field === 'overs' ? '0.1' : '1'}
                                min={0}
                                placeholder="—"
                                value={val ?? ''}
                                onChange={(e) =>
                                  updateBowlingRow(row.rowId, {
                                    [field]: parseNullableInput(e.target.value),
                                  })
                                }
                                className={`${CELL_INPUT_CLASS} ${
                                  val === null ? 'border-amber-500/70 bg-amber-950/30' : ''
                                }`}
                              />
                            </td>
                          );
                        })}
                        <td className="py-2 px-1 text-center font-mono text-[11px] text-zinc-300">
                          {row.economyPdf !== null ? formatDecimal2(row.economyPdf) : formatDecimal2(econCalc)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold text-[#F5D76E]">
                          {pts !== null ? formatPointsDisplay(pts) : 'Pending'}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                              isElig
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                            }`}
                          >
                            {isElig ? 'Eligible' : `${calcEntry.innings}/${draftMinInnings}`}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      bowlingRows: prev.bowlingRows.filter((r) => r.rowId !== row.rowId),
                                    }
                                  : prev
                              )
                            }
                            className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                            aria-label="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {draft.rawTextPreview && (
            <div className="border-t border-[#251F11] px-4 py-2.5 bg-[#0B0B0D]">
              <button
                type="button"
                onClick={() => setShowRawText((v) => !v)}
                className="text-[11px] font-semibold text-zinc-400 hover:text-[#F5D76E] cursor-pointer"
              >
                {showRawText ? 'Hide raw extracted PDF text' : 'Show raw extracted PDF text (for verification)'}
              </button>
              {showRawText && (
                <pre className="mt-2 p-3 rounded bg-black border border-zinc-800 text-[10.5px] text-zinc-300 whitespace-pre-wrap max-h-40 overflow-y-auto font-mono">
                  {draft.rawTextPreview}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. Uploaded PDF History & Management */}
      <div className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-[#F0D27A] uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#D4AF37]" />
              Uploaded PDF Management ({pdfImports.length})
            </h4>
            <p className="text-xs text-zinc-400 mt-0.5">
              Deleting or reprocessing a PDF safely updates only that PDF&apos;s contribution — statistics from other PDFs and manual entries are preserved.
            </p>
          </div>
        </div>

        {pdfImports.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-400 border border-dashed border-[#3D3214] rounded-md">
            No PDFs uploaded yet. Upload your first Batting or Bowling statistics PDF above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[780px] tabular-nums">
              <thead>
                <tr className="bg-[#15130E] text-[#D4AF37] border-b border-[#3D3214] text-[10.5px] uppercase">
                  <th className="py-2.5 px-3">PDF File</th>
                  <th className="py-2.5 px-2 text-center">Season</th>
                  <th className="py-2.5 px-2 text-center">Format</th>
                  <th className="py-2.5 px-2">Team</th>
                  <th className="py-2.5 px-2 text-center">Type</th>
                  <th className="py-2.5 px-2 text-center">Players</th>
                  <th className="py-2.5 px-2 text-center">Source</th>
                  <th className="py-2.5 px-2 text-center">Status</th>
                  <th className="py-2.5 px-2">Uploaded</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#251F11]">
                {pdfImports.map((rec) => {
                  const cat = rec.documentCategory ?? rec.pdfType;
                  const rowCount =
                    cat === 'other'
                      ? 0
                      : rec.pdfType === 'batting'
                        ? (rec.battingRows ?? []).length
                        : (rec.bowlingRows ?? []).length;
                  const teamName = teamMap.get(rec.teamId)?.name ?? 'Unknown Team';
                  const isIndividual = rec.uploadScope === 'individual';

                  return (
                    <tr key={rec.id} className="hover:bg-[#191408]/60">
                      <td className="py-2.5 px-3 font-semibold text-white max-w-[240px]">
                        <div className="truncate" title={rec.fileName}>{rec.fileName}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500 font-normal mt-0.5">
                          <span>{formatBytes(rec.fileSize)}</span>
                          {isIndividual ? (
                            <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35 font-semibold">
                              Individual{rec.targetPlayerName ? ` · ${rec.targetPlayerName}` : ''}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.2 rounded bg-zinc-700/40 text-zinc-300 font-semibold">
                              Team PDF
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-[#F5D76E]">
                        S-{rec.seasonNumber}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rec.format === 'BIG'
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-[#B91C3C] text-white'
                          }`}
                        >
                          {rec.format}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-zinc-300">{teamName}</td>
                      <td className="py-2.5 px-2 text-center capitalize text-zinc-200 font-medium">
                        {cat}
                      </td>
                      <td className="py-2.5 px-2 text-center font-bold text-white">
                        {cat === 'other' ? '—' : rowCount}
                      </td>
                      <td className="py-2.5 px-2 text-center text-[10.5px] text-zinc-400">
                        {rec.extractionMethod === 'pdf_text'
                          ? 'Text'
                          : rec.extractionMethod === 'ocr'
                            ? 'OCR'
                            : rec.extractionMethod === 'manual'
                              ? 'File'
                              : 'Mixed'}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize ${
                            rec.status === 'confirmed'
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                              : rec.status === 'edited'
                                ? 'bg-blue-500/15 text-blue-300 border border-blue-500/35'
                                : 'bg-rose-500/15 text-rose-300 border border-rose-500/35'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-zinc-400 text-[11px]">
                        {new Date(rec.uploadedAt).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {cat !== 'other' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleEditExistingImport(rec)}
                                className="p-1.5 rounded border border-[#4A3B17] text-[#F5D76E] hover:bg-[#221B0E] cursor-pointer"
                                title="Edit extracted data"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleReprocessSaved(rec)}
                                className="p-1.5 rounded border border-blue-800/70 text-blue-300 hover:bg-blue-950/60 cursor-pointer"
                                title={
                                  rec.storedPdfBase64
                                    ? 'Reprocess PDF automatically'
                                    : 'Re-upload PDF to reprocess'
                                }
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {confirmDeleteId === rec.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteImport(rec)}
                                className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-500 cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-1 rounded border border-zinc-700 text-zinc-300 text-[10px] cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rec.id)}
                              className="p-1.5 rounded border border-rose-900/70 text-rose-400 hover:bg-rose-950/60 cursor-pointer"
                              title="Delete PDF and safely remove its imported stats"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

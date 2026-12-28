import { useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, ChevronRight, Search, Trophy, Users } from 'lucide-react';
import {
  calculateBattingRankings,
  formatDecimal2,
  formatPointsDisplay,
  formatSignedDecimal,
} from '../engine/playerRankingEngine';
import {
  BATTING_STAT_CATEGORIES,
  BattingStatCategoryId,
  calculateBattingStatCategory,
  getStatCategoryHeading,
} from '../engine/statsCategoryEngine';
import { getBestContrastTextColor } from '../storage/themePrefs';
import { FCCDatabase, RankingViewMode, TournamentFormat } from '../types/fcc';
import { BattingPlayerRankingRow, PlayerRankingTheme } from '../types/players';
import { PlayerProfileModal } from './PlayerProfileModal';
import { CategoryStatDropdown } from './CategoryStatDropdown';
import { DownloadPicButton } from './DownloadPicButton';
import { StatRecordsTable } from './StatRecordsTable';
import type { PosterColumn, PosterConfig, PosterLimit, PosterRow } from '../engine/posterGenerator';
import {
  getSeasonTransitionClass,
  getTop3RowClass,
  useSeasonTransition,
} from './useSeasonTransition';

interface BattingRankingViewProps {
  db: FCCDatabase;
  playerTheme: PlayerRankingTheme;
  isLightTheme?: boolean;
  isPureSolidTheme?: boolean;
  canEdit?: boolean;
  onUpdateDb?: (nextDb: FCCDatabase) => void;
  onRequestAdminUnlock?: () => void;
  onOpenAdminBatting: () => void;
}

export function BattingRankingView({
  db,
  playerTheme,
  isLightTheme = false,
  isPureSolidTheme = false,
  canEdit = false,
  onUpdateDb,
  onRequestAdminUnlock,
  onOpenAdminBatting,
}: BattingRankingViewProps) {
  const [statCategory, setStatCategory] = useState<BattingStatCategoryId>('official_ranking');
  const [format, setFormat] = useState<TournamentFormat>('BIG');
  const [snapshotSeason, setSnapshotSeason] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<RankingViewMode>('short');
  const [search, setSearch] = useState('');
  const [showIneligible, setShowIneligible] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const result = useMemo(
    () => calculateBattingRankings(db, format, snapshotSeason),
    [db, format, snapshotSeason]
  );

  const statResult = useMemo(
    () =>
      statCategory === 'official_ranking'
        ? null
        : calculateBattingStatCategory(statCategory, db, result.allRows),
    [statCategory, db, result.allRows]
  );

  const query = search.trim().toLowerCase();
  const visibleEligible = useMemo(
    () =>
      query
        ? result.eligibleRows.filter(
            (r) =>
              r.player.name.toLowerCase().includes(query) ||
              r.latestTeamName.toLowerCase().includes(query)
          )
        : result.eligibleRows,
    [result.eligibleRows, query]
  );

  const visibleIneligible = useMemo(
    () =>
      query
        ? result.ineligibleRows.filter(
            (r) =>
              r.player.name.toLowerCase().includes(query) ||
              r.latestTeamName.toLowerCase().includes(query)
          )
        : result.ineligibleRows,
    [result.ineligibleRows, query]
  );

  const selectedRow: BattingPlayerRankingRow | undefined = result.allRows.find(
    (r) => r.player.id === selectedPlayerId
  );

  const isBig = format === 'BIG';
  const isTeamColorMode = playerTheme === 'team';
  const seasonOrder = snapshotSeason === null ? Number.MAX_SAFE_INTEGER : snapshotSeason;
  const seasonTransitionDir = useSeasonTransition(seasonOrder);
  const seasonTransitionClass = getSeasonTransitionClass(seasonTransitionDir);

  const shellClass = isBig
    ? 'border-[#1E40AF] bg-[#071126] rounded-[var(--site-card-radius)] border'
    : 'border-[#5C1D28] bg-[#180B0E] rounded-[var(--site-card-radius)] border';

  const headerClass = isBig
    ? 'bg-[#0B1B3B] border-b border-[#1E3A8A]'
    : 'bg-gradient-to-b from-[#261015] to-[#180B0E] border-b border-[#5C1D28]/80';

  const theadRowClass = isBig
    ? 'bg-[#0D214A] text-blue-200/80 border-b border-[#1E40AF]'
    : 'bg-[#210D12] text-rose-100/75 border-b border-[#5C1D28]';

  const activeBtnClass = isBig ? 'bg-[#2563EB] text-white' : 'bg-[#B91C3C] text-white';

  const controlGroupClass = isBig
    ? 'bg-black/35 border border-[#3B82F6]/35'
    : 'bg-[#12080A] border border-[#5C1D28]';

  const surfaceHexForContrast = isBig ? '#071126' : '#180B0E';

  const renderMoveCell = (
    delta: number | null | undefined,
    isDarkText: boolean,
    useTeamContrast: boolean
  ) => {
    const hasUp = delta !== null && delta !== undefined && delta > 0;
    const hasDown = delta !== null && delta !== undefined && delta < 0;
    if (hasUp) {
      return (
        <span
          className={`inline-flex items-center gap-[2px] text-[10px] sm:text-[11px] font-semibold leading-none tabular-nums whitespace-nowrap ${
            useTeamContrast && isDarkText ? 'text-emerald-800' : 'text-emerald-400'
          }`}
          title={`Moved up ${delta}`}
        >
          <span className="text-[7px]" aria-hidden="true">▲</span>
          <span>[+{delta}]</span>
        </span>
      );
    }
    if (hasDown) {
      return (
        <span
          className={`inline-flex items-center gap-[2px] text-[10px] sm:text-[11px] font-semibold leading-none tabular-nums whitespace-nowrap ${
            useTeamContrast && isDarkText ? 'text-rose-800' : 'text-rose-400'
          }`}
          title={`Moved down ${Math.abs(delta)}`}
        >
          <span className="text-[7px]" aria-hidden="true">▼</span>
          <span>[{delta}]</span>
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center text-[10px] sm:text-[11px] font-medium leading-none tabular-nums whitespace-nowrap ${
          useTeamContrast
            ? isDarkText
              ? 'text-[#0B0B0D]/60'
              : 'text-white/60'
            : 'text-zinc-500'
        }`}
        title="No ranking movement"
      >
        [-]
      </span>
    );
  };

  const renderPointCell = (value: number, useTeamContrast: boolean, isDarkText: boolean) => {
    const cls =
      value === 0
        ? useTeamContrast
          ? isDarkText
            ? 'text-[#0B0B0D]/45 font-normal'
            : 'text-white/45 font-normal'
          : 'text-zinc-500/75 font-normal'
        : value > 0
          ? useTeamContrast && isDarkText
            ? 'text-emerald-900 font-semibold'
            : 'text-emerald-400 font-semibold'
          : useTeamContrast && isDarkText
            ? 'text-rose-900 font-semibold'
            : 'text-rose-400 font-semibold';
    return (
      <td className={`px-2 py-2 text-center text-[12px] tabular-nums whitespace-nowrap font-mono ${cls}`}>
        {value === 0 ? '0' : formatSignedDecimal(value)}
      </td>
    );
  };

  const renderStatCell = (value: number | string, useTeamContrast: boolean, isDarkText: boolean) => {
    const isZero = value === 0;
    const cls = isZero
      ? useTeamContrast
        ? isDarkText
          ? 'text-[#0B0B0D]/45 font-normal'
          : 'text-white/45 font-normal'
        : 'text-zinc-500/75 font-normal'
      : useTeamContrast
        ? isDarkText
          ? 'text-[#0B0B0D]/90 font-medium'
          : 'text-white/90 font-medium'
        : 'text-zinc-200 font-medium';
    return (
      <td className={`px-2 py-2 text-center text-[12px] tabular-nums whitespace-nowrap ${cls}`}>
        {value}
      </td>
    );
  };

  return (
    <div className="space-y-6">
      <div className={`overflow-visible ${shellClass}`}>
        {/* Header Bar */}
        <div className={`px-3 sm:px-6 pt-4 pb-3 rounded-t-[var(--site-card-radius)] ${headerClass}`}>
          <div className="mb-3.5">
            <CategoryStatDropdown
              headingText="FCC BATTING RANKING"
              formatSeasonSubtitle={`${isBig ? 'BIG FORMAT' : 'MINI FORMAT'} | ${
                snapshotSeason === null ? 'LATEST' : `AFTER S-${snapshotSeason}`
              }`}
              options={BATTING_STAT_CATEGORIES}
              selectedId={statCategory}
              onChange={(id) => setStatCategory(id as BattingStatCategoryId)}
              variant={isBig ? 'blue' : 'red'}
            />
          </div>

          {/* Inline LATEST season dropdown */}
          <div className="flex items-center justify-between gap-[6px] mb-1.5 w-full flex-nowrap">
            <div className="flex items-center gap-2 min-w-0">
              <div className="relative inline-flex items-center shrink-0">
                <select
                  aria-label="Select batting ranking season"
                  value={snapshotSeason === null ? 'LATEST' : `S-${snapshotSeason}`}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'LATEST') {
                      setSnapshotSeason(null);
                    } else {
                      const match = /^S-(\d+)$/.exec(val);
                      setSnapshotSeason(match ? Number.parseInt(match[1], 10) : null);
                    }
                  }}
                  className={`appearance-none rounded-[4px] h-[28px] py-[4px] pl-[10px] pr-[26px] text-[11px] font-bold leading-none focus:outline-none focus:ring-2 cursor-pointer transition-colors ${
                    isBig
                      ? 'bg-[#0D214A] border border-[#3B82F6]/55 text-[#DBEAFE] hover:border-[#60A5FA] focus:ring-[#3B82F6]'
                      : 'bg-[#210D12] border border-[#5C1D28] text-[#FFE4E6] hover:border-[#DC2646] focus:ring-[#B91C3C]'
                  }`}
                >
                  <option
                    value="LATEST"
                    className={isLightTheme ? 'bg-white text-slate-900' : 'bg-[#0B0B0D] text-white'}
                  >
                    LATEST
                  </option>
                  {result.availableSeasons.map((s) => (
                    <option
                      key={s}
                      value={`S-${s}`}
                      className={isLightTheme ? 'bg-white text-slate-900' : 'bg-[#0B0B0D] text-white'}
                    >
                      After S-{s}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className={`w-3.5 h-3.5 pointer-events-none absolute right-[7px] top-1/2 -translate-y-1/2 ${
                    isBig ? 'text-[#60A5FA]' : 'text-[#DC2646]'
                  }`}
                />
              </div>
            </div>

            <DownloadPicButton
              variant={isBig ? 'blue' : 'red'}
              totalCount={statResult ? statResult.rows.length : visibleEligible.length}
              disabled={Boolean(statResult?.unavailableReason)}
              getConfig={(limit: PosterLimit): PosterConfig => {
                const fmtLabel = isBig ? 'Big Format' : 'Mini Format';
                const snapLabel = snapshotSeason === null ? 'Latest' : `After S-${snapshotSeason}`;

                if (statResult) {
                  const cols: PosterColumn[] = [
                    { key: 'rank', label: 'Rank', align: 'center', width: 0.65 },
                    { key: 'entity', label: 'Player', align: 'left', width: viewMode === 'full' ? 2.5 : 3.3 },
                    ...(viewMode === 'full'
                      ? statResult.extraHeaders.map((h, i) => ({
                          key: `ex${i}`,
                          label: h,
                          align: 'center' as const,
                          width: 0.85,
                        }))
                      : []),
                    { key: 'primary', label: statResult.primaryHeader, align: 'right', width: 1.1, highlight: true },
                  ];
                  const pRows: PosterRow[] = statResult.rows.map((r) => {
                    const values: Record<string, string> = { primary: r.primaryValueDisplay };
                    r.extraValues.forEach((v, i) => {
                      values[`ex${i}`] = v;
                    });
                    return {
                      rank: r.rank,
                      isTied: r.isTied,
                      name: r.entityName,
                      subtitle: r.subtitle,
                      colorHex: r.colorHex,
                      values,
                    };
                  });
                  const activeOpt = BATTING_STAT_CATEGORIES.find((c) => c.id === statCategory);
                  return {
                    heading: getStatCategoryHeading('FCC Batting Ranking', activeOpt),
                    subtitle: `${fmtLabel} | ${snapLabel}`,
                    categoryTag: undefined,
                    isTeamColorMode,
                    isRedVariant: !isBig,
                    columns: cols,
                    rows: pRows,
                    limit,
                  };
                }

                const cols: PosterColumn[] =
                  viewMode === 'full'
                    ? [
                        { key: 'rank', label: 'Rank', align: 'center', width: 0.6 },
                        { key: 'move', label: 'Move', align: 'center', width: 0.75 },
                        { key: 'entity', label: 'Player', align: 'left', width: 2.5 },
                        { key: 'inngs', label: 'INNGS', align: 'center', width: 0.7 },
                        { key: 'runs', label: 'Runs', align: 'center', width: 0.75 },
                        { key: 'fifties', label: '50s', align: 'center', width: 0.6 },
                        { key: 'hundreds', label: '100s', align: 'center', width: 0.6 },
                        { key: 'sr', label: 'SR', align: 'center', width: 0.8 },
                        { key: 'point', label: 'Point', align: 'right', width: 0.85 },
                        { key: 'rating', label: 'Rating', align: 'right', width: 0.95, highlight: true },
                      ]
                    : [
                        { key: 'rank', label: 'Rank', align: 'center', width: 0.65 },
                        { key: 'move', label: 'Move', align: 'center', width: 0.8 },
                        { key: 'entity', label: 'Player', align: 'left', width: 3.1 },
                        { key: 'inngs', label: 'INNGS', align: 'right', width: 0.75 },
                        { key: 'point', label: 'Point', align: 'right', width: 0.9 },
                        { key: 'rating', label: 'Rating', align: 'right', width: 1.0, highlight: true },
                      ];

                const pRows: PosterRow[] = visibleEligible.map((r) => ({
                  rank: r.rank,
                  isTied: r.isTied,
                  moveDelta: r.rankDelta,
                  name: r.player.name,
                  subtitle: r.latestTeamName || undefined,
                  colorHex: r.latestTeamColor || '#D4AF37',
                  values: {
                    inngs: String(r.totalInnings),
                    runs: String(r.totalRuns),
                    fifties: String(r.total50 + r.totalFinal50),
                    hundreds: String(r.total100 + r.totalFinal100),
                    sr: r.totalBallsFaced > 0 ? formatDecimal2(r.overallStrikeRate) : '—',
                    point: formatPointsDisplay(r.effectivePoints),
                    rating: formatDecimal2(r.rating),
                  },
                }));

                return {
                  heading: 'FCC Batting Ranking',
                  subtitle: `${fmtLabel} | ${snapLabel}`,
                  isTeamColorMode,
                  isRedVariant: !isBig,
                  columns: cols,
                  rows: pRows,
                  limit,
                  footerLeft: `Rating = Effective Points ÷ Total Innings  •  ${fmtLabel}`,
                };
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mb-[10px] text-[10.5px] sm:text-[11px] font-medium text-zinc-300 tabular-nums">
            <span className={isBig ? 'text-blue-200/80' : 'text-rose-100/75'}>
              {result.eligibleRows.length} Ranked
              {result.ineligibleRows.length > 0 ? ` · ${result.ineligibleRows.length} Ineligible` : ''}
            </span>
            <span>
              Completed: <strong className="text-white">{result.completedSeasonsCount}</strong>
              {' · '}Min Inn:{' '}
              <strong className="text-white">
                {result.eligibilityConfigured ? result.minInningsRequired : 'Unset (Admin)'}
              </strong>
            </span>
          </div>

          {/* Single-Row Control Bar: BIG / MINI left, Short / Full flush right (exact match to Team Ranking) */}
          <div className="flex items-center justify-between gap-[6px] w-full flex-nowrap">
            <div
              className={`inline-flex items-center gap-[2px] p-[2px] rounded-[4px] shrink-0 ${controlGroupClass}`}
              role="tablist"
              aria-label="Batting ranking format"
            >
              {(['BIG', 'MINI'] as TournamentFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  role="tab"
                  aria-selected={format === fmt}
                  onClick={() => {
                    setFormat(fmt);
                    setSnapshotSeason(null);
                  }}
                  className={`inline-flex items-center justify-center rounded-[4px] h-[28px] px-3 text-[10.5px] font-bold tracking-wide leading-none transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    format === fmt ? activeBtnClass : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>

            <div
              className={`ml-auto inline-flex items-center gap-[2px] p-[2px] rounded-[4px] shrink-0 ${controlGroupClass}`}
              role="tablist"
              aria-label="Batting ranking table view mode"
            >
              {(['short', 'full'] as RankingViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                  className={`inline-flex items-center justify-center rounded-[4px] h-[28px] px-[9px] text-[10.5px] font-bold tracking-wide leading-none transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === mode ? activeBtnClass : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {mode === 'short' ? 'Short' : 'Full'}
                </button>
              ))}
            </div>
          </div>

          {/* Compact Search Bar */}
          {result.allRows.length > 0 && (
            <div className="relative mt-2.5 max-w-[300px]">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search player or team..."
                className={`w-full h-[30px] pl-8 pr-3 text-xs rounded-[4px] text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 ${
                  isBig
                    ? 'bg-black/35 border border-[#3B82F6]/35 focus:ring-[#3B82F6]'
                    : 'bg-[#12080A] border border-[#5C1D28] focus:ring-[#B91C3C]'
                }`}
              />
            </div>
          )}
        </div>

        {/* Selected Batting Stat Category Table OR Official Ranking */}
        {statResult ? (
          <StatRecordsTable
            result={statResult}
            viewMode={viewMode}
            isBig={isBig}
            isTeamColorMode={isTeamColorMode}
            isPureSolidTheme={isPureSolidTheme}
            seasonTransitionClass={seasonTransitionClass}
            transitionKey={`${statCategory}-${format}-${snapshotSeason ?? 'LATEST'}`}
            entityLabel="Player"
            onSelectEntity={(id) => setSelectedPlayerId(id)}
          />
        ) : (
          <>
            {/* Unconfigured Seasons Notice */}
            {!result.eligibilityConfigured && (
              <div className="px-4 py-2.5 bg-amber-500/15 border-b border-amber-500/35 flex items-center gap-2 text-xs text-amber-200">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>
                  Eligibility minimum innings for <strong>{result.completedSeasonsCount} seasons</strong> ({format} format) is not configured yet. Set it in <strong>Admin Panel → Ranking Eligibility</strong>.
                </span>
              </div>
            )}

            {/* Leaderboard Table */}
            {result.allRows.length === 0 ? (
          <div className="p-12 text-center">
            <Trophy className="w-8 h-8 text-[var(--site-accent)]/70 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-white">
              No {format} Batting Records Yet
            </h3>
            <p className="text-xs sm:text-sm text-zinc-300 mt-1 max-w-md mx-auto">
              Add players and season-wise batting statistics in the Admin Panel to automatically calculate official FCC Batting Rankings.
            </p>
            <button
              type="button"
              onClick={onOpenAdminBatting}
              className="mt-5 px-5 py-2 text-xs font-bold uppercase tracking-wider rounded-[4px] bg-[#D4AF37] text-black hover:opacity-90 cursor-pointer"
            >
              Open Batting Data Entry
            </button>
          </div>
        ) : visibleEligible.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-300">
            {query
              ? 'No eligible batters match your search.'
              : `No batters meet the minimum ${result.minInningsRequired ?? 0} innings requirement yet.`}
          </div>
        ) : (
          <div
            className={
              viewMode === 'short'
                ? 'overflow-x-hidden px-1.5 sm:px-2'
                : 'overflow-x-auto [-webkit-overflow-scrolling:touch]'
            }
          >
            <table
              className={`theme-ranking-table w-full text-left font-sans ${
                viewMode === 'full' ? 'min-w-[2050px]' : 'is-short-mode table-fixed'
              }`}
            >
              {viewMode === 'short' && (
                <colgroup>
                  <col className="w-[34px] sm:w-[54px]" />
                  <col className="w-[46px] sm:w-[68px]" />
                  <col />
                  <col className="w-[44px] sm:w-[76px]" />
                  <col className="w-[54px] sm:w-[96px]" />
                  <col className="w-[56px] sm:w-[104px]" />
                </colgroup>
              )}
              <thead>
                {viewMode === 'short' ? (
                  <tr className={`text-[11px] font-medium tracking-normal ${theadRowClass}`}>
                    <th className="py-[10px] pl-1.5 pr-1 sm:pl-5 sm:pr-2 text-center">Rank</th>
                    <th className="py-[10px] px-1 sm:px-2 text-center">Move</th>
                    <th className="py-[10px] px-1.5 sm:px-3">Name</th>
                    <th className="py-[10px] px-1 sm:px-3 text-right">INNGS</th>
                    <th className="py-[10px] px-1 sm:px-3 text-right">Point</th>
                    <th className="py-[10px] pl-1 pr-1.5 sm:pl-3 sm:pr-5 text-right">Rating</th>
                  </tr>
                ) : (
                  <tr className={`text-[11px] font-medium tracking-normal ${theadRowClass}`}>
                    <th className="static py-[10px] pl-3 pr-2 text-center whitespace-nowrap">Rank</th>
                    <th className="static py-[10px] px-2 text-center whitespace-nowrap">Move</th>
                    <th className="static py-[10px] px-3 min-w-[155px] whitespace-nowrap">Name</th>
                    <th className="py-[10px] px-3 min-w-[130px] whitespace-nowrap" title="Team represented in latest played season">Team</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">INNGS</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">Runs</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">Run Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">Balls</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">SR</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">SR Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">30s</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">30 Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">50s</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">50 Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">70s</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">70 Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">100s</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">100 Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">F30</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">F30 Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">F50</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">F50 Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">F70</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">F70 Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">F100</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">F100 Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">Ducks</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">Duck Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">NO</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">NO Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">Skip</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">Skip Pts</th>
                    <th className="py-[10px] px-2 text-center whitespace-nowrap">Raw Pts</th>
                    <th className="py-[10px] px-2.5 text-center whitespace-nowrap">Point</th>
                    <th className="py-[10px] pl-2.5 pr-4 text-right whitespace-nowrap">Rating</th>
                  </tr>
                )}
              </thead>
              <tbody
                key={`${format}-${snapshotSeason ?? 'LATEST'}`}
                className={`divide-y tabular-nums ${
                  isBig ? 'divide-[#162C5B]' : 'divide-[rgba(185,45,70,0.22)]'
                } ${seasonTransitionClass}`}
              >
                {visibleEligible.map((row) => {
                  const isRank1 = row.rank === 1;
                  const top3Class = getTop3RowClass(row.rank, isBig ? 'blue' : 'red');
                  const teamHex = row.latestTeamColor;
                  const useTeamColor = isTeamColorMode && Boolean(teamHex);

                  const leftContrast = useTeamColor && teamHex
                    ? getBestContrastTextColor(
                        teamHex,
                        isPureSolidTheme ? 1 : 0.42,
                        surfaceHexForContrast
                      )
                    : null;
                  const rightContrast = useTeamColor && teamHex
                    ? getBestContrastTextColor(
                        teamHex,
                        isPureSolidTheme ? 1 : 0.16,
                        surfaceHexForContrast
                      )
                    : null;
                  const isLeftDarkText = leftContrast === '#0B0B0D';
                  const isRightDarkText = rightContrast === '#0B0B0D';

                  const rowBg = useTeamColor
                    ? 'team-color-row'
                    : isBig
                      ? isRank1
                        ? 'bg-[#102A5E] hover:bg-[#153575]'
                        : 'hover:bg-[#0D1E42]'
                      : isRank1
                        ? 'bg-[#240E14] hover:bg-[rgba(185,45,70,0.2)]'
                        : 'hover:bg-[rgba(185,45,70,0.14)]';

                  const rowStyle: React.CSSProperties | undefined =
                    useTeamColor && teamHex
                      ? ({
                          ['--team-color' as string]: teamHex,
                          ...(isRank1 ? { borderTop: `2px solid ${teamHex}` } : {}),
                        } as React.CSSProperties)
                      : undefined;

                  const rankText = row.isTied ? '=' : String(row.rank ?? 0);

                  const nameClass = useTeamColor
                    ? isLeftDarkText
                      ? 'text-[#0B0B0D]'
                      : 'text-white'
                    : 'text-white group-hover:text-[var(--site-accent-bright)]';

                  const subTextClass = useTeamColor
                    ? isLeftDarkText
                      ? 'text-[#0B0B0D]/75'
                      : 'text-white/75'
                    : 'text-zinc-400';

                  const neutralMetricClass = useTeamColor
                    ? isRightDarkText
                      ? isRank1
                        ? 'text-[#0B0B0D] font-bold'
                        : 'text-[#0B0B0D]/85 font-medium'
                      : isRank1
                        ? 'text-white font-bold'
                        : 'text-white/85 font-medium'
                    : isRank1
                      ? 'text-zinc-100 font-bold'
                      : 'text-zinc-300 font-medium';

                  const ratingClass = useTeamColor
                    ? isRightDarkText
                      ? 'text-[#0B0B0D] font-extrabold'
                      : 'text-white font-extrabold'
                    : isBig
                      ? 'text-[#93C5FD] font-extrabold'
                      : 'text-[#FDA4AF] font-extrabold';

                  const rankNumClass = useTeamColor
                    ? isLeftDarkText
                      ? 'text-[#0B0B0D] font-extrabold'
                      : 'text-white font-extrabold'
                    : isRank1
                      ? isBig
                        ? 'text-[#93C5FD] font-extrabold'
                        : 'text-[#FDA4AF] font-extrabold'
                      : 'text-white font-bold';

                  return (
                    <tr
                      key={row.player.id}
                      style={rowStyle}
                      onClick={() => setSelectedPlayerId(row.player.id)}
                      className={`cursor-pointer transition-colors group ${rowBg} ${top3Class}`}
                    >
                      {/* 1. Rank (no leading zeros) */}
                      <td
                        className={
                          viewMode === 'short'
                            ? 'py-2.5 sm:py-3 pl-1.5 pr-1 sm:pl-5 sm:pr-2 text-center text-[13px] sm:text-sm whitespace-nowrap'
                            : 'static py-2 pl-3 pr-2 text-center text-[13px] whitespace-nowrap'
                        }
                      >
                        <span className={rankNumClass}>{rankText}</span>
                      </td>

                      {/* 2. Move */}
                      <td
                        className={
                          viewMode === 'short'
                            ? 'py-2.5 sm:py-3 px-0.5 sm:px-2 text-center whitespace-nowrap'
                            : 'static py-2 px-2 text-center whitespace-nowrap'
                        }
                      >
                        {renderMoveCell(row.rankDelta, isLeftDarkText, useTeamColor)}
                      </td>

                      {/* 3. Name */}
                      <td
                        className={
                          viewMode === 'short'
                            ? 'py-2.5 sm:py-3 px-1.5 sm:px-3 min-w-0'
                            : 'static py-2 px-3 min-w-[155px] whitespace-nowrap'
                        }
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {useTeamColor && teamHex && (
                            <span
                              className="w-2 h-2 rounded-full shrink-0 border border-white/40"
                              style={{ backgroundColor: teamHex }}
                              title={`Latest team color: ${row.latestTeamName} (${teamHex})`}
                            />
                          )}
                          <div className="min-w-0">
                            <div
                              className={`font-semibold text-[12.5px] sm:text-sm leading-tight truncate ${nameClass}`}
                            >
                              {row.player.name}
                            </div>
                            {isTeamColorMode && (
                              <div className={`text-[10.5px] truncate ${subTextClass}`}>
                                {row.latestTeamName}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {viewMode === 'short' ? (
                        <>
                          {/* 4. INNGS */}
                          <td
                            className={`py-2.5 sm:py-3 px-1 sm:px-3 text-right text-[12px] sm:text-sm whitespace-nowrap ${neutralMetricClass}`}
                          >
                            {row.totalInnings}
                          </td>

                          {/* 5. Point */}
                          <td
                            className={`py-2.5 sm:py-3 px-1 sm:px-3 text-right text-[11.5px] sm:text-sm whitespace-nowrap ${neutralMetricClass}`}
                          >
                            {formatPointsDisplay(row.effectivePoints)}
                          </td>

                          {/* 6. Rating */}
                          <td className="py-2.5 sm:py-3 pl-1 pr-1.5 sm:pl-3 sm:pr-5 text-right whitespace-nowrap">
                            <span className="inline-flex items-center justify-end gap-1">
                              <span className={`text-[12.5px] sm:text-base ${ratingClass}`}>
                                {formatDecimal2(row.rating)}
                              </span>
                              <ChevronRight
                                className={`hidden sm:inline-block w-3.5 h-3.5 ${
                                  useTeamColor
                                    ? isRightDarkText
                                      ? 'text-[#0B0B0D]/55'
                                      : 'text-white/60'
                                    : 'text-zinc-500 group-hover:text-white'
                                }`}
                              />
                            </span>
                          </td>
                        </>
                      ) : (
                        <>
                          <td
                            className={`py-2 px-3 text-xs whitespace-nowrap ${
                              useTeamColor
                                ? isRightDarkText
                                  ? 'text-[#0B0B0D]/85'
                                  : 'text-white/85'
                                : 'text-zinc-300'
                            }`}
                          >
                            {row.latestTeamName}
                          </td>
                          {renderStatCell(row.totalInnings, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.totalRuns, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumRunPoints, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.totalBallsFaced, useTeamColor, isRightDarkText)}
                          {renderStatCell(formatDecimal2(row.overallStrikeRate), useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumStrikeRatePoints, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.total30, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumRegular30Points, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.total50, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumRegular50Points, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.total70, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumRegular70Points, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.total100, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumRegular100Points, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.totalFinal30, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumFinal30Points, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.totalFinal50, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumFinal50Points, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.totalFinal70, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumFinal70Points, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.totalFinal100, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumFinal100Points, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.totalDucks, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumDuckPenaltyPoints, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.totalNotOuts, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.sumNotOutBonusPoints, useTeamColor, isRightDarkText)}
                          {renderStatCell(row.seasonsSkipped, useTeamColor, isRightDarkText)}
                          {renderPointCell(row.totalSkipDeduction, useTeamColor, isRightDarkText)}
                          <td className={`px-2 py-2 text-center text-[12px] font-mono whitespace-nowrap ${neutralMetricClass}`}>
                            {formatPointsDisplay(row.rawEarnedPoints)}
                          </td>
                          <td className={`px-2.5 py-2 text-center text-[13px] font-mono whitespace-nowrap ${neutralMetricClass}`}>
                            {formatPointsDisplay(row.effectivePoints)}
                          </td>
                          <td className="pl-2.5 pr-4 py-2 text-right whitespace-nowrap">
                            <span className="inline-flex items-center justify-end gap-1.5">
                              <span className={`text-[15px] ${ratingClass}`}>
                                {formatDecimal2(row.rating)}
                              </span>
                              <ChevronRight
                                className={`w-3.5 h-3.5 ${
                                  useTeamColor
                                    ? isRightDarkText
                                      ? 'text-[#0B0B0D]/55'
                                      : 'text-white/60'
                                    : 'text-zinc-500 group-hover:text-white'
                                }`}
                              />
                            </span>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div
          className={`px-4 sm:px-6 py-3 rounded-b-[var(--site-card-radius)] flex flex-wrap items-center justify-between gap-2 text-xs border-t ${
            isBig
              ? 'bg-[#0A1836] border-[#1E3A8A] text-blue-200/75'
              : 'bg-[#14090C] border-[#5C1D28]/80 text-rose-100/65'
          }`}
        >
          <span>Rating = Effective Career Points ÷ Total Innings · Separate {format} Format</span>
          <span>Click any player for full point breakdown</span>
        </div>
          </>
        )}
      </div>

      {/* Ineligible Players Drawer */}
      {!statResult && result.ineligibleRows.length > 0 && (
        <div className="theme-card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowIneligible((v) => !v)}
            className="w-full px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--site-row-hover)] cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-[var(--site-accent)]" />
              <span className="text-sm font-bold text-[var(--site-text)]">
                Ineligible Player Profiles ({visibleIneligible.length})
              </span>
              <span className="text-xs text-[var(--site-text-muted)] hidden sm:inline">
                Excluded from official leaderboard · Below {result.minInningsRequired} innings
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[var(--site-text-muted)] transition-transform ${
                showIneligible ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showIneligible && (
            <div className="border-t border-[var(--site-border-subtle)] overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left min-w-[540px] tabular-nums">
                <thead>
                  <tr className="bg-[var(--site-surface-alt)] text-[var(--site-text-muted)] border-b border-[var(--site-border)] text-[11px] uppercase">
                    <th className="py-2 px-4">Player</th>
                    <th className="py-2 px-3">Team</th>
                    <th className="py-2 px-3 text-right">Runs</th>
                    <th className="py-2 px-3 text-right">Innings</th>
                    <th className="py-2 px-3 text-right">Effective Pts</th>
                    <th className="py-2 px-4 text-right">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--site-border-subtle)]">
                  {visibleIneligible.map((row) => (
                    <tr
                      key={row.player.id}
                      onClick={() => setSelectedPlayerId(row.player.id)}
                      className="cursor-pointer hover:bg-[var(--site-row-hover)]"
                    >
                      <td className="py-2.5 px-4 font-semibold text-[var(--site-text)]">{row.player.name}</td>
                      <td className="py-2.5 px-3 text-[var(--site-text-secondary)]">{row.latestTeamName}</td>
                      <td className="py-2.5 px-3 text-right">{row.totalRuns}</td>
                      <td className="py-2.5 px-3 text-right text-amber-400 font-semibold">
                        {row.totalInnings} / {result.minInningsRequired}
                      </td>
                      <td className="py-2.5 px-3 text-right">{formatPointsDisplay(row.effectivePoints)}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-[var(--site-accent-bright)]">
                        {formatDecimal2(row.rating)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {selectedRow && (
        <PlayerProfileModal
          mode="batting"
          row={selectedRow}
          db={db}
          canEdit={canEdit}
          onUpdateDb={onUpdateDb}
          onRequestAdminUnlock={onRequestAdminUnlock}
          onClose={() => setSelectedPlayerId(null)}
        />
      )}
    </div>
  );
}

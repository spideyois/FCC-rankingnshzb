import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, Trophy, Users } from 'lucide-react';
import {
  calculateAllRounderRankings,
  formatDecimal2,
} from '../engine/playerRankingEngine';
import {
  ALLROUNDER_STAT_CATEGORIES,
  AllRounderStatCategoryId,
  calculateAllRounderStatCategory,
  getStatCategoryHeading,
} from '../engine/statsCategoryEngine';
import { getBestContrastTextColor } from '../storage/themePrefs';
import { FCCDatabase, RankingViewMode, TournamentFormat } from '../types/fcc';
import {
  AllRounderPlayerRankingRow,
  AllRounderSelectionMode,
  PlayerRankingTheme,
} from '../types/players';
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

interface AllRounderRankingViewProps {
  db: FCCDatabase;
  playerTheme: PlayerRankingTheme;
  isLightTheme?: boolean;
  isPureSolidTheme?: boolean;
  canEdit?: boolean;
  onUpdateDb?: (nextDb: FCCDatabase) => void;
  onRequestAdminUnlock?: () => void;
}

function encodeSelection(mode: AllRounderSelectionMode, season: number | null): string {
  if (mode === 'career' || season === null) return 'LATEST';
  if (mode === 'after_season') return `AFTER-${season}`;
  return `ONLY-${season}`;
}

function decodeSelection(val: string): { mode: AllRounderSelectionMode; season: number | null } {
  const afterMatch = /^AFTER-(\d+)$/.exec(val);
  if (afterMatch) {
    return { mode: 'after_season', season: Number.parseInt(afterMatch[1], 10) };
  }
  const onlyMatch = /^ONLY-(\d+)$/.exec(val);
  if (onlyMatch) {
    return { mode: 'single_season', season: Number.parseInt(onlyMatch[1], 10) };
  }
  return { mode: 'career', season: null };
}

export function AllRounderRankingView({
  db,
  playerTheme,
  isLightTheme = false,
  isPureSolidTheme = false,
  canEdit = false,
  onUpdateDb,
  onRequestAdminUnlock,
}: AllRounderRankingViewProps) {
  const [statCategory, setStatCategory] = useState<AllRounderStatCategoryId>('official_ranking');
  const [format, setFormat] = useState<TournamentFormat>('BIG');
  const [selection, setSelection] = useState<{
    mode: AllRounderSelectionMode;
    season: number | null;
  }>({ mode: 'career', season: null });
  const [viewMode, setViewMode] = useState<RankingViewMode>('short');
  const [search, setSearch] = useState('');
  const [showExcluded, setShowExcluded] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const result = useMemo(
    () => calculateAllRounderRankings(db, format, selection),
    [db, format, selection]
  );

  const statResult = useMemo(
    () =>
      statCategory === 'official_ranking'
        ? null
        : calculateAllRounderStatCategory(
            statCategory,
            db,
            format,
            selection.season,
            result.allRows,
            result.eligibleRows
          ),
    [statCategory, db, format, selection.season, result.allRows, result.eligibleRows]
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

  const visibleExcluded = useMemo(
    () =>
      query
        ? result.excludedRows.filter(
            (r) =>
              r.player.name.toLowerCase().includes(query) ||
              r.latestTeamName.toLowerCase().includes(query) ||
              (r.exclusionReason ?? '').toLowerCase().includes(query)
          )
        : result.excludedRows,
    [result.excludedRows, query]
  );

  const selectedRow: AllRounderPlayerRankingRow | undefined = result.allRows.find(
    (r) => r.player.id === selectedPlayerId
  );

  const isBig = format === 'BIG';
  const isTeamColorMode = playerTheme === 'team';
  const seasonOrder =
    selection.mode === 'career' || selection.season === null
      ? Number.MAX_SAFE_INTEGER
      : selection.season + (selection.mode === 'single_season' ? 0.5 : 0);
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

  const scopeLabel =
    selection.mode === 'career'
      ? 'Career (Latest)'
      : selection.mode === 'after_season'
        ? `Cumulative After S-${selection.season}`
        : `Season-${selection.season} Only`;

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

  return (
    <div className="space-y-6">
      <div className={`overflow-visible ${shellClass}`}>
        {/* Header Bar */}
        <div className={`px-3 sm:px-6 pt-4 pb-3 rounded-t-[var(--site-card-radius)] ${headerClass}`}>
          <div className="mb-3.5">
            <CategoryStatDropdown
              headingText="FCC ALL-ROUNDER RANKING"
              formatSeasonSubtitle={`${isBig ? 'BIG FORMAT' : 'MINI FORMAT'} | ${
                selection.mode === 'career' || selection.season === null
                  ? 'LATEST'
                  : selection.mode === 'after_season'
                    ? `AFTER S-${selection.season}`
                    : `SEASON-${selection.season} ONLY`
              }`}
              options={ALLROUNDER_STAT_CATEGORIES}
              selectedId={statCategory}
              onChange={(id) => setStatCategory(id as AllRounderStatCategoryId)}
              variant={isBig ? 'blue' : 'red'}
            />
          </div>

          {/* Season / Career Filter Dropdown */}
          <div className="flex items-center justify-between gap-[6px] mb-1.5 w-full flex-nowrap">
            <div className="flex items-center gap-2 min-w-0">
              <div className="relative inline-flex items-center shrink-0">
                <select
                  aria-label="Select all-rounder ranking period"
                  value={encodeSelection(selection.mode, selection.season)}
                  onChange={(e) => setSelection(decodeSelection(e.target.value))}
                  className={`appearance-none rounded-[4px] h-[28px] py-[4px] pl-[10px] pr-[26px] text-[11px] font-bold leading-none focus:outline-none focus:ring-2 cursor-pointer transition-colors max-w-[148px] sm:max-w-none truncate ${
                    isBig
                      ? 'bg-[#0D214A] border border-[#3B82F6]/55 text-[#DBEAFE] hover:border-[#60A5FA] focus:ring-[#3B82F6]'
                      : 'bg-[#210D12] border border-[#5C1D28] text-[#FFE4E6] hover:border-[#DC2646] focus:ring-[#B91C3C]'
                  }`}
                >
                  <optgroup
                    label="Career / Cumulative"
                    className={isLightTheme ? 'bg-white text-slate-900' : 'bg-[#0B0B0D] text-zinc-400'}
                  >
                    <option
                      value="LATEST"
                      className={isLightTheme ? 'bg-white text-slate-900' : 'bg-[#0B0B0D] text-white'}
                    >
                      LATEST (Career)
                    </option>
                    {result.availableSeasons.map((s) => (
                      <option
                        key={`after-${s}`}
                        value={`AFTER-${s}`}
                        className={isLightTheme ? 'bg-white text-slate-900' : 'bg-[#0B0B0D] text-white'}
                      >
                        After S-{s}
                      </option>
                    ))}
                  </optgroup>
                  {result.availableSeasons.length > 0 && (
                    <optgroup
                      label="Season-wise"
                      className={isLightTheme ? 'bg-white text-slate-900' : 'bg-[#0B0B0D] text-zinc-400'}
                    >
                      {result.availableSeasons.map((s) => (
                        <option
                          key={`only-${s}`}
                          value={`ONLY-${s}`}
                          className={isLightTheme ? 'bg-white text-slate-900' : 'bg-[#0B0B0D] text-white'}
                        >
                          Season-{s} Only
                        </option>
                      ))}
                    </optgroup>
                  )}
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
                const snapLabel =
                  selection.mode === 'career' || selection.season === null
                    ? 'Latest'
                    : selection.mode === 'after_season'
                      ? `After S-${selection.season}`
                      : `Season-${selection.season} Only`;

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
                    { key: 'primary', label: statResult.primaryHeader, align: 'right', width: 1.15, highlight: true },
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
                  const activeOpt = ALLROUNDER_STAT_CATEGORIES.find((c) => c.id === statCategory);
                  return {
                    heading: getStatCategoryHeading('FCC All-Rounder Ranking', activeOpt),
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
                        { key: 'rank', label: 'Rank', align: 'center', width: 0.65 },
                        { key: 'move', label: 'Move', align: 'center', width: 0.8 },
                        { key: 'entity', label: 'Player', align: 'left', width: 2.7 },
                        { key: 'bat', label: 'Batting', align: 'right', width: 0.9 },
                        { key: 'bowl', label: 'Bowling', align: 'right', width: 0.9 },
                        { key: 'ar', label: 'All-Rounder', align: 'right', width: 1.15, highlight: true },
                      ]
                    : [
                        { key: 'rank', label: 'Rank', align: 'center', width: 0.65 },
                        { key: 'move', label: 'Move', align: 'center', width: 0.8 },
                        { key: 'entity', label: 'Player', align: 'left', width: 3.3 },
                        { key: 'ar', label: 'Rating', align: 'right', width: 1.2, highlight: true },
                      ];

                const pRows: PosterRow[] = visibleEligible.map((r) => ({
                  rank: r.rank,
                  isTied: r.isTied,
                  moveDelta: r.rankDelta,
                  name: r.player.name,
                  subtitle: r.latestTeamName || undefined,
                  colorHex: r.latestTeamColor || '#D4AF37',
                  values: {
                    bat: r.battingRating !== null ? formatDecimal2(r.battingRating) : '—',
                    bowl: r.bowlingRating !== null ? formatDecimal2(r.bowlingRating) : '—',
                    ar: r.allRounderRating !== null ? formatDecimal2(r.allRounderRating) : '—',
                  },
                }));

                return {
                  heading: 'FCC All-Rounder Ranking',
                  subtitle: `${fmtLabel} | ${snapLabel}`,
                  isTeamColorMode,
                  isRedVariant: !isBig,
                  columns: cols,
                  rows: pRows,
                  limit,
                  footerLeft: `All-rounder Rating = Batting × Bowling  •  ${fmtLabel}`,
                };
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mb-[10px] text-[10.5px] sm:text-[11px] font-medium text-zinc-300 tabular-nums">
            <span className={isBig ? 'text-blue-200/80' : 'text-rose-100/75'}>
              {result.eligibleRows.length} Ranked
              {result.excludedRows.length > 0 ? ` · ${result.excludedRows.length} Excluded` : ''}
            </span>
            <span>
              Formula: <strong className="text-white">Batting × Bowling</strong>
              {result.minInningsRequired !== null && result.minInningsRequired > 0 && (
                <>
                  {' · '}Min Total Inn: <strong className="text-white">{result.minInningsRequired} (Bat + Bowl)</strong>
                </>
              )}
            </span>
          </div>

          {/* Single-Row Control Bar: BIG / MINI left, Short / Full flush right */}
          <div className="flex items-center justify-between gap-[6px] w-full flex-nowrap">
            <div
              className={`inline-flex items-center gap-[2px] p-[2px] rounded-[4px] shrink-0 ${controlGroupClass}`}
              role="tablist"
              aria-label="All-rounder ranking format"
            >
              {(['BIG', 'MINI'] as TournamentFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  role="tab"
                  aria-selected={format === fmt}
                  onClick={() => {
                    setFormat(fmt);
                    setSelection({ mode: 'career', season: null });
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
              aria-label="All-rounder ranking table view mode"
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
                placeholder="Search all-rounder or team..."
                className={`w-full h-[30px] pl-8 pr-3 text-xs rounded-[4px] text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 ${
                  isBig
                    ? 'bg-black/35 border border-[#3B82F6]/35 focus:ring-[#3B82F6]'
                    : 'bg-[#12080A] border border-[#5C1D28] focus:ring-[#B91C3C]'
                }`}
              />
            </div>
          )}
        </div>

        {/* Selected All-Rounder Stat Category Table OR Official Ranking */}
        {statResult ? (
          <StatRecordsTable
            result={statResult}
            viewMode={viewMode}
            isBig={isBig}
            isTeamColorMode={isTeamColorMode}
            isPureSolidTheme={isPureSolidTheme}
            seasonTransitionClass={seasonTransitionClass}
            transitionKey={`${statCategory}-${format}-${selection.mode}-${selection.season ?? 'LATEST'}`}
            entityLabel="Player"
            onSelectEntity={(id) => setSelectedPlayerId(id)}
          />
        ) : (
          <>
            {/* Leaderboard Table */}
            {result.allRows.length === 0 ? (
          <div className="p-12 text-center">
            <Trophy className="w-8 h-8 text-[var(--site-accent)]/70 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-white">
              No {format} All-rounders Yet
            </h3>
            <p className="text-xs sm:text-sm text-zinc-300 mt-1 max-w-md mx-auto">
              All-rounder Ratings calculate automatically once players have qualifying stats in both FCC Batting Ranking and FCC Bowling Ranking.
            </p>
          </div>
        ) : visibleEligible.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-300">
            {query
              ? 'No qualifying all-rounders match your search.'
              : `No players qualify in both Batting and Bowling with positive ratings for ${scopeLabel}.`}
          </div>
        ) : (
          <div className="overflow-x-auto [-webkit-overflow-scrolling:touch]">
            <table
              className={`theme-ranking-table w-full text-left font-sans ${
                viewMode === 'short' ? 'is-short-mode table-fixed' : 'min-w-[540px]'
              }`}
            >
              {viewMode === 'short' ? (
                <colgroup>
                  <col className="w-[46px] sm:w-[64px]" />
                  <col className="w-[54px] sm:w-[76px]" />
                  <col />
                  <col className="w-[116px] sm:w-[156px]" />
                </colgroup>
              ) : (
                <colgroup>
                  <col className="w-[48px] sm:w-[64px]" />
                  <col className="w-[56px] sm:w-[76px]" />
                  <col />
                  <col className="w-[92px] sm:w-[128px]" />
                  <col className="w-[92px] sm:w-[128px]" />
                  <col className="w-[112px] sm:w-[154px]" />
                </colgroup>
              )}
              <thead>
                {viewMode === 'short' ? (
                  <tr className={`text-[11px] font-medium tracking-normal ${theadRowClass}`}>
                    <th className="py-[10px] pl-2 pr-1 sm:pl-5 sm:pr-2 text-center whitespace-nowrap">Rank</th>
                    <th className="py-[10px] px-1 sm:px-2 text-center whitespace-nowrap">Move</th>
                    <th className="py-[10px] px-2 sm:px-3 whitespace-nowrap">Player Name</th>
                    <th className="py-[10px] pl-1 pr-2.5 sm:pl-3 sm:pr-5 text-right whitespace-nowrap">
                      All-rounder Rating
                    </th>
                  </tr>
                ) : (
                  <tr className={`text-[11px] font-medium tracking-normal ${theadRowClass}`}>
                    <th className="py-[10px] pl-2 pr-1 sm:pl-5 sm:pr-2 text-center whitespace-nowrap">Rank</th>
                    <th className="py-[10px] px-1 sm:px-2 text-center whitespace-nowrap">Move</th>
                    <th className="py-[10px] px-2 sm:px-3 whitespace-nowrap">Player Name</th>
                    <th className="py-[10px] px-2 sm:px-3 text-right whitespace-nowrap">Batting Rating</th>
                    <th className="py-[10px] px-2 sm:px-3 text-right whitespace-nowrap">Bowling Rating</th>
                    <th className="py-[10px] pl-2 pr-2.5 sm:pl-3 sm:pr-5 text-right whitespace-nowrap">
                      All-rounder Rating
                    </th>
                  </tr>
                )}
              </thead>
              <tbody
                key={`${format}-${selection.mode}-${selection.season ?? 'LATEST'}`}
                className={`divide-y tabular-nums ${
                  isBig ? 'divide-[#162C5B]' : 'divide-[rgba(185,45,70,0.22)]'
                } ${seasonTransitionClass}`}
              >
                {visibleEligible.map((row) => {
                  const isRank1 = row.rank === 1;
                  const top3Class = getTop3RowClass(row.rank, isBig ? 'blue' : 'red');
                  const teamHex = row.latestTeamColor;
                  const useTeamColor = isTeamColorMode && Boolean(teamHex);

                  const leftContrast =
                    useTeamColor && teamHex
                      ? getBestContrastTextColor(
                          teamHex,
                          isPureSolidTheme ? 1 : 0.42,
                          surfaceHexForContrast
                        )
                      : null;
                  const rightContrast =
                    useTeamColor && teamHex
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

                  const rankText =
                    row.rank !== null ? (row.isTied ? '=' : String(row.rank)) : '—';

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
                      {/* 1. Rank */}
                      <td className="py-2.5 sm:py-3 pl-2 pr-1 sm:pl-5 sm:pr-2 text-center text-[13px] sm:text-sm whitespace-nowrap">
                        <span className={rankNumClass}>{rankText}</span>
                      </td>

                      {/* 2. Move */}
                      <td className="py-2.5 sm:py-3 px-1 sm:px-2 text-center whitespace-nowrap">
                        {renderMoveCell(row.rankDelta, isLeftDarkText, useTeamColor)}
                      </td>

                      {/* 3. Player Name */}
                      <td className="py-2.5 sm:py-3 px-2 sm:px-3 min-w-0">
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

                      {viewMode === 'full' && (
                        <>
                          {/* 4. Batting Rating */}
                          <td
                            className={`py-2.5 sm:py-3 px-2 sm:px-3 text-right text-[12px] sm:text-sm font-mono whitespace-nowrap ${neutralMetricClass}`}
                          >
                            {row.battingRating !== null ? formatDecimal2(row.battingRating) : '—'}
                          </td>

                          {/* 5. Bowling Rating */}
                          <td
                            className={`py-2.5 sm:py-3 px-2 sm:px-3 text-right text-[12px] sm:text-sm font-mono whitespace-nowrap ${neutralMetricClass}`}
                          >
                            {row.bowlingRating !== null ? formatDecimal2(row.bowlingRating) : '—'}
                          </td>
                        </>
                      )}

                      {/* All-rounder Rating (col 4 in Short, col 6 in Full) */}
                      <td className="py-2.5 sm:py-3 pl-2 pr-2.5 sm:pl-3 sm:pr-5 text-right whitespace-nowrap">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <span className={`text-[13.5px] sm:text-base font-mono ${ratingClass}`}>
                            {row.allRounderRating !== null
                              ? formatDecimal2(row.allRounderRating)
                              : '—'}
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
          <span>
            FCC All-rounder Ranking · {format} Format · {scopeLabel}
          </span>
          <span>Live: Batting Rating × Bowling Rating</span>
        </div>
          </>
        )}
      </div>

      {/* Excluded / Non-Qualifying Players */}
      {!statResult && result.excludedRows.length > 0 && (
        <div className="theme-card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowExcluded((v) => !v)}
            className="w-full px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--site-row-hover)] cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-[var(--site-accent)]" />
              <span className="text-sm font-bold text-[var(--site-text)]">
                Non-Qualifying Players ({visibleExcluded.length})
              </span>
              <span className="text-xs text-[var(--site-text-muted)] hidden sm:inline">
                Requires Batting &amp; Bowling Ratings (&gt; 0) and min combined innings
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[var(--site-text-muted)] transition-transform ${
                showExcluded ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showExcluded && (
            <div className="border-t border-[var(--site-border-subtle)] overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left min-w-[540px] tabular-nums">
                <thead>
                  <tr className="bg-[var(--site-surface-alt)] text-[var(--site-text-muted)] border-b border-[var(--site-border)] text-[11px] uppercase">
                    <th className="py-2 px-4">Player</th>
                    <th className="py-2 px-3 text-right">Total Inn</th>
                    <th className="py-2 px-3 text-right">Batting</th>
                    <th className="py-2 px-3 text-right">Bowling</th>
                    <th className="py-2 px-4">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--site-border-subtle)]">
                  {visibleExcluded.map((row) => (
                    <tr
                      key={row.player.id}
                      onClick={() => setSelectedPlayerId(row.player.id)}
                      className="cursor-pointer hover:bg-[var(--site-row-hover)]"
                    >
                      <td className="py-2.5 px-4 font-semibold text-[var(--site-text)]">
                        {row.player.name}
                      </td>
                      <td
                        className="py-2.5 px-3 text-right font-mono text-[var(--site-text-secondary)]"
                        title={`${row.battingInnings} batting + ${row.bowlingInnings} bowling`}
                      >
                        {row.totalInnings}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[var(--site-text-secondary)]">
                        {row.battingRating !== null ? formatDecimal2(row.battingRating) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[var(--site-text-secondary)]">
                        {row.bowlingRating !== null ? formatDecimal2(row.bowlingRating) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-amber-400 font-medium">
                        {row.exclusionReason ?? 'Not eligible'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {selectedRow && onUpdateDb && (
        <PlayerProfileModal
          mode="player"
          player={selectedRow.player}
          initialFormat={format}
          initialTab="batting"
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

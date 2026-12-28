import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Trophy } from 'lucide-react';
import { formatRating, formatSignedPoints, parseSnapshotSeason } from '../engine/rankingEngine';
import {
  calculateTeamStatCategory,
  getStatCategoryHeading,
  TEAM_STAT_CATEGORIES,
  TeamStatCategoryId,
} from '../engine/statsCategoryEngine';
import { getBestContrastTextColor } from '../storage/themePrefs';
import {
  FCCDatabase,
  RankingBoxTheme,
  RankingFormat,
  RankingViewMode,
  SnapshotOption,
  TeamRankingStats,
} from '../types/fcc';
import { TeamCrest } from './TeamCrest';
import { CategoryStatDropdown } from './CategoryStatDropdown';
import { DownloadPicButton } from './DownloadPicButton';
import { StatRecordsTable } from './StatRecordsTable';
import type { PosterColumn, PosterConfig, PosterLimit, PosterRow } from '../engine/posterGenerator';
import {
  getSeasonOrderFromSnapshot,
  getSeasonTransitionClass,
  getTop3RowClass,
  useSeasonTransition,
} from './useSeasonTransition';

const FORMAT_OPTIONS: RankingFormat[] = ['BIG', 'MINI', 'COMBINED'];

interface RankingTableProps {
  db: FCCDatabase;
  rows: TeamRankingStats[];
  format: RankingFormat;
  onFormatChange: (format: RankingFormat) => void;
  snapshotValue: string;
  availableSnapshots: SnapshotOption[];
  onSnapshotChange: (value: string) => void;
  isLightTheme?: boolean;
  isPureSolidTheme?: boolean;
  boxTheme: RankingBoxTheme;
  viewMode: RankingViewMode;
  onViewModeChange: (mode: RankingViewMode) => void;
  onSelectTeam: (teamId: string) => void;
  showDelta: boolean;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export function RankingTable({
  db,
  rows,
  format,
  onFormatChange,
  snapshotValue,
  availableSnapshots,
  onSnapshotChange,
  isLightTheme = false,
  isPureSolidTheme = false,
  boxTheme,
  viewMode,
  onViewModeChange,
  onSelectTeam,
  showDelta,
  emptyActionLabel,
  onEmptyAction,
}: RankingTableProps) {
  const [statCategory, setStatCategory] = useState<TeamStatCategoryId>('official_ranking');
  const snapshotSeason = parseSnapshotSeason(snapshotValue);
  const statResult = useMemo(
    () =>
      statCategory === 'official_ranking'
        ? null
        : calculateTeamStatCategory(statCategory, db, rows, format, snapshotSeason),
    [statCategory, db, rows, format, snapshotSeason]
  );
  const isSplitBlue = boxTheme === 'split' && format === 'BIG';
  const isSplitRed = boxTheme === 'split' && format === 'MINI';
  const isTeamColorMode = boxTheme === 'team';
  const seasonOrder = getSeasonOrderFromSnapshot(snapshotValue);
  const seasonTransitionDir = useSeasonTransition(seasonOrder);
  const seasonTransitionClass = getSeasonTransitionClass(seasonTransitionDir);

  // Container & header palette depending on active Ranking Box Theme
  const shellClass = isSplitBlue
    ? 'border-[#1E40AF] bg-[#071126] shadow-[0_14px_40px_-16px_rgba(37,99,235,0.42)] rounded-[var(--site-card-radius)] border'
    : isSplitRed
      ? 'border-[#5C1D28] bg-[#180B0E] rounded-[var(--site-card-radius)] border'
      : 'theme-card';

  const topBarClass = isSplitBlue
    ? 'bg-[#0B1B3B] border-b border-[#1E3A8A]'
    : isSplitRed
      ? 'bg-gradient-to-b from-[#261015] to-[#180B0E] border-b border-[#5C1D28]/80'
      : 'bg-[var(--site-surface-alt)] border-b border-[var(--site-border-subtle)]';

  const theadRowClass = isSplitBlue
    ? 'bg-[#0D214A] text-blue-200/80 border-b border-[#1E40AF]'
    : isSplitRed
      ? 'bg-[#210D12] text-rose-100/75 border-b border-[#5C1D28]'
      : 'bg-[var(--site-surface-alt)] text-[var(--site-text-muted)] border-b border-[var(--site-border)]';

  const dividerClass = isSplitBlue
    ? 'divide-[#162C5B]'
    : isSplitRed
      ? 'divide-[rgba(185,45,70,0.22)]'
      : 'divide-[var(--site-border-subtle)]';

  const footerClass = isSplitBlue
    ? 'bg-[#0A1836] border-t border-[#1E3A8A] text-blue-200/75'
    : isSplitRed
      ? 'bg-[#14090C] border-t border-[#5C1D28]/80 text-rose-100/65'
      : 'bg-[var(--site-surface-alt)] border-t border-[var(--site-border-subtle)] text-[var(--site-text-muted)]';

  const toggleActiveClass = isSplitBlue
    ? 'bg-[#2563EB] text-white'
    : isSplitRed
      ? 'bg-[#B91C3C] text-white'
      : 'theme-active-accent';

  const controlGroupClass = isSplitBlue
    ? 'bg-black/35 border border-[#3B82F6]/35'
    : isSplitRed
      ? 'bg-[#12080A] border border-[#5C1D28]'
      : 'bg-[var(--site-surface)] border border-[var(--site-border)]';

  const snapshotSelectClass = isSplitBlue
    ? 'bg-[#0D214A] border border-[#3B82F6]/55 text-[#DBEAFE] hover:border-[#60A5FA] focus:ring-[#3B82F6]'
    : isSplitRed
      ? 'bg-[#210D12] border border-[#5C1D28] text-[#FFE4E6] hover:border-[#DC2646] focus:ring-[#B91C3C]'
      : 'bg-[var(--site-surface)] border border-[var(--site-border)] text-[var(--site-accent-bright)] hover:border-[var(--site-accent)] focus:ring-[var(--site-accent)]';

  const snapshotChevronClass = isSplitBlue
    ? 'text-[#60A5FA]'
    : isSplitRed
      ? 'text-[#DC2646]'
      : 'text-[var(--site-accent)]';

  const topAccentHex = isSplitBlue
    ? '#3B82F6'
    : isSplitRed
      ? '#B91C3C'
      : 'var(--site-accent)';

  const surfaceHexForContrast = isSplitBlue
    ? '#071126'
    : isSplitRed
      ? '#180B0E'
      : isLightTheme
        ? '#FFFFFF'
        : '#14110B';

  const headerControls = (
    <div className={`px-3 sm:px-6 pt-4 pb-3 rounded-t-[var(--site-card-radius)] ${topBarClass}`}>
      {/* Glamour Dark Blue & Gold Title Box — Team Records & Statistics Dropdown */}
      <div className="mb-3.5">
        <CategoryStatDropdown
          headingText="FCC TEAM RANKING"
          formatSeasonSubtitle={`${
            format === 'BIG' ? 'BIG FORMAT' : format === 'MINI' ? 'MINI FORMAT' : 'COMBINED FORMAT'
          } | ${(
            availableSnapshots.find((s) => s.value === snapshotValue)?.label ?? snapshotValue
          ).toUpperCase()}`}
          options={TEAM_STAT_CATEGORIES}
          selectedId={statCategory}
          onChange={(id) => setStatCategory(id as TeamStatCategoryId)}
          variant={isSplitRed ? 'red' : 'blue'}
        />
      </div>

      {/* Inline LATEST season dropdown + count */}
      <div className="flex items-center justify-between gap-[6px] mb-[10px] w-full flex-nowrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative inline-flex items-center shrink-0">
            <select
              id="season-selector"
              aria-label="Select ranking season"
              value={snapshotValue}
              onChange={(e) => onSnapshotChange(e.target.value)}
              className={`appearance-none rounded-[4px] h-[28px] py-[4px] pl-[10px] pr-[26px] text-[11px] font-bold leading-none focus:outline-none focus:ring-2 cursor-pointer transition-colors ${snapshotSelectClass}`}
            >
              {availableSnapshots.map((snap) => (
                <option
                  key={snap.value}
                  value={snap.value}
                  className={
                    isSplitBlue || isSplitRed || !isLightTheme
                      ? 'bg-[#0B0B0D] text-white'
                      : 'bg-white text-slate-900'
                  }
                >
                  {snap.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className={`w-3.5 h-3.5 pointer-events-none absolute right-[7px] top-1/2 -translate-y-1/2 ${snapshotChevronClass}`}
            />
          </div>

          <span
            className={`text-[11px] sm:text-xs font-medium tabular-nums whitespace-nowrap hidden min-[400px]:inline ${
              isSplitBlue
                ? 'text-blue-200/80'
                : isSplitRed
                  ? 'text-rose-100/75'
                  : 'text-[var(--site-text-muted)]'
            }`}
          >
            {rows.length} {rows.length === 1 ? 'Team' : 'Teams'}
          </span>
        </div>

        <DownloadPicButton
          variant={isSplitRed ? 'red' : 'blue'}
          totalCount={statResult ? statResult.rows.length : rows.length}
          disabled={Boolean(statResult?.unavailableReason)}
          getConfig={(limit: PosterLimit): PosterConfig => {
            const fmtLabel =
              format === 'BIG' ? 'Big Format' : format === 'MINI' ? 'Mini Format' : 'Combined Format';
            const snapLabel =
              availableSnapshots.find((s) => s.value === snapshotValue)?.label ?? snapshotValue;
            const prettySnap = snapLabel === 'LATEST' ? 'Latest' : snapLabel;

            if (statResult) {
              const cols: PosterColumn[] = [
                { key: 'rank', label: 'Rank', align: 'center', width: 0.7 },
                { key: 'entity', label: 'Team', align: 'left', width: viewMode === 'full' ? 2.6 : 3.4 },
                ...(viewMode === 'full'
                  ? statResult.extraHeaders.map((h, i) => ({
                      key: `ex${i}`,
                      label: h,
                      align: 'center' as const,
                      width: 0.9,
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
                  colorHex: r.colorHex,
                  logoUrl: r.teamObj?.logoUrl,
                  shortCode: r.teamObj?.shortCode ?? r.entityShortCode,
                  values,
                };
              });
              const activeOpt = TEAM_STAT_CATEGORIES.find((c) => c.id === statCategory);
              return {
                heading: getStatCategoryHeading('FCC Team Ranking', activeOpt),
                subtitle: `${fmtLabel} | ${prettySnap}`,
                categoryTag: undefined,
                isTeamColorMode,
                isRedVariant: format === 'MINI',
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
                    { key: 'entity', label: 'Team', align: 'left', width: 2.5 },
                    { key: 'played', label: 'Match', align: 'center', width: 0.7 },
                    { key: 'won', label: 'W', align: 'center', width: 0.6 },
                    { key: 'lost', label: 'L', align: 'center', width: 0.6 },
                    { key: 'champ', label: 'Titles', align: 'center', width: 0.7 },
                    { key: 'ru', label: 'RU', align: 'center', width: 0.6 },
                    { key: 'points', label: 'Point', align: 'right', width: 0.85 },
                    { key: 'rating', label: 'Rating', align: 'right', width: 0.95, highlight: true },
                  ]
                : [
                    { key: 'rank', label: 'Rank', align: 'center', width: 0.65 },
                    { key: 'move', label: 'Move', align: 'center', width: 0.8 },
                    { key: 'entity', label: 'Team', align: 'left', width: 3.1 },
                    { key: 'played', label: 'Match', align: 'right', width: 0.8 },
                    { key: 'points', label: 'Point', align: 'right', width: 0.95 },
                    { key: 'rating', label: 'Rating', align: 'right', width: 1.05, highlight: true },
                  ];

            const pRows: PosterRow[] = rows.map((row) => ({
              rank: row.rank,
              isTied: row.isTied,
              moveDelta: showDelta ? row.rankDelta : null,
              name: row.team.name,
              colorHex: row.team.primaryColor || '#D4AF37',
              logoUrl: row.team.logoUrl,
              shortCode: row.team.shortCode,
              values: {
                played: String(row.played),
                won: String(row.won),
                lost: String(row.lost),
                champ: String(row.championships),
                ru: String(row.runnerUps),
                points: formatSignedPoints(row.points),
                rating: formatRating(row.played > 0 ? row.points / row.played : 0),
              },
            }));

            return {
              heading: 'FCC Team Ranking',
              subtitle: `${fmtLabel} | ${prettySnap}`,
              isTeamColorMode,
              isRedVariant: format === 'MINI',
              columns: cols,
              rows: pRows,
              limit,
              footerLeft: 'Rating = Total Points ÷ Total Matches Played  •  Official FCC Team Ranking',
            };
          }}
        />
      </div>

      {/* Single-Row Control Bar: BIG/MINI/COMBINED left, Short/Full flush right */}
      <div className="flex items-center justify-between gap-[6px] w-full flex-nowrap">
        <div
          className={`inline-flex items-center gap-[2px] p-[2px] rounded-[4px] shrink-0 ${controlGroupClass}`}
          role="tablist"
          aria-label="Ranking format selector"
        >
          {FORMAT_OPTIONS.map((opt) => {
            const isActive = format === opt;
            const activeStyle =
              boxTheme === 'split' && opt === 'BIG'
                ? 'bg-[#2563EB] text-white'
                : boxTheme === 'split' && opt === 'MINI'
                  ? 'bg-[#B91C3C] text-white'
                  : 'theme-active-accent';
            return (
              <button
                key={opt}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onFormatChange(opt)}
                className={`inline-flex items-center justify-center rounded-[4px] h-[28px] px-[8px] text-[10.5px] font-bold tracking-wide leading-none transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? activeStyle
                    : isSplitBlue || isSplitRed
                      ? 'text-zinc-300 hover:text-white'
                      : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        <div
          className={`ml-auto inline-flex items-center gap-[2px] p-[2px] rounded-[4px] shrink-0 ${controlGroupClass}`}
          role="tablist"
          aria-label="Ranking table view mode"
        >
          {(['short', 'full'] as RankingViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={viewMode === mode}
              onClick={() => onViewModeChange(mode)}
              className={`inline-flex items-center justify-center rounded-[4px] h-[28px] px-[9px] text-[10.5px] font-bold tracking-wide leading-none transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === mode
                  ? toggleActiveClass
                  : isSplitBlue || isSplitRed
                    ? 'text-zinc-300 hover:text-white'
                    : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
              }`}
            >
              {mode === 'short' ? 'Short' : 'Full'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  if (rows.length === 0) {
    return (
      <div className={`overflow-visible transition-colors duration-200 font-sans ${shellClass}`}>
        {headerControls}
        <div className="p-12 text-center">
          <Trophy className="w-8 h-8 text-[var(--site-accent)]/70 mx-auto mb-3" />
          <h3 className={`text-base font-semibold ${isSplitBlue || isSplitRed ? 'text-white' : 'text-[var(--site-text)]'}`}>
            No Ranking Records Yet
          </h3>
          <p className={`text-sm mt-1 max-w-md mx-auto ${isSplitBlue || isSplitRed ? 'text-zinc-300' : 'text-[var(--site-text-muted)]'}`}>
            Add teams, tournaments, and match results in the Admin Panel to automatically calculate official FCC rankings.
          </p>
          {emptyActionLabel && onEmptyAction && (
            <button
              type="button"
              onClick={onEmptyAction}
              className="mt-5 px-5 py-2.5 text-sm font-semibold bg-[var(--site-accent)] text-[var(--site-on-accent)] rounded-[4px] hover:opacity-90 transition-opacity cursor-pointer"
            >
              {emptyActionLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`overflow-visible transition-colors duration-200 font-sans ${shellClass}`}
    >
      {headerControls}

      {statResult ? (
        <StatRecordsTable
          result={statResult}
          viewMode={viewMode}
          isBig={format !== 'MINI'}
          isTeamColorMode={isTeamColorMode}
          isPureSolidTheme={isPureSolidTheme}
          seasonTransitionClass={seasonTransitionClass}
          transitionKey={`${statCategory}-${format}-${snapshotValue}`}
          entityLabel="Team"
          onSelectEntity={onSelectTeam}
        />
      ) : (
        <>
          <div
        className={
          viewMode === 'short'
            ? 'overflow-x-hidden px-1.5 sm:px-2'
            : 'overflow-x-auto [-webkit-overflow-scrolling:touch]'
        }
      >
        <table
          className={`theme-ranking-table w-full text-left font-sans ${
            viewMode === 'full' ? 'min-w-[1440px]' : 'is-short-mode table-fixed'
          }`}
        >
          {viewMode === 'short' && (
            <colgroup>
              <col className="w-[64px] sm:w-[96px]" />
              <col />
              <col className="w-[40px] sm:w-[88px]" />
              <col className="w-[48px] sm:w-[100px]" />
              <col className="w-[52px] sm:w-[116px]" />
            </colgroup>
          )}
          <thead>
            {viewMode === 'short' ? (
              <tr className={`text-[11px] font-medium tracking-normal ${theadRowClass}`}>
                <th className="py-[10px] px-1 sm:pl-6 sm:pr-2 text-left">Rank</th>
                <th className="py-[10px] px-1 sm:px-4">Team</th>
                <th className="py-[10px] px-1 sm:px-4 text-right">Match</th>
                <th className="py-[10px] px-1 sm:px-4 text-right">Point</th>
                <th className="py-[10px] px-1 sm:pl-4 sm:pr-6 text-right">Rating</th>
              </tr>
            ) : (
              <tr className={`text-[11px] font-medium tracking-normal ${theadRowClass}`}>
                <th
                  className="static py-[10px] pl-3 pr-2 w-[78px] min-w-[78px] max-w-[78px] text-left whitespace-nowrap"
                  title="Official rank & movement vs previous season (= for ties)"
                >
                  Rank
                </th>
                <th
                  className="static py-[10px] px-3 min-w-[168px] max-w-[230px] whitespace-nowrap"
                  title="Team name (select any row for full history)"
                >
                  Team
                </th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="Match: Total matches played">Match</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="Champ: Champion finish (+80 pts each)">Champ</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="Undef: Undefeated Champion bonus (+10 pts each)">Undef</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="RU: Runner-up finish (+50 pts each)">RU</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="3rd KO: 3rd (Knockout) finish (+30 pts each)">3rd KO</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="4th KO: 4th (Knockout) finish (+20 pts each)">4th KO</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="3rd Last: 3rd (Last in group) finish (0 pts each)">3rd Last</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="4th Last: 4th (Last in group) finish (0 pts each)">4th Last</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="5th Last: 5th (Last in group) finish (-5 pts each)">5th Last</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="6th Last: 6th (last in grp) finish (-7 pts each)">6th Last</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="DNQ: Didn't qualify penalty (-5 pts each)">DNQ</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="Grp W: Group stage win (+5 pts each)">Grp W</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="KO W: Knockout win (+10 pts each)">KO W</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="Grp L: Group stage loss (-3 pts each)">Grp L</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="KO L: Knockout loss (-3 pts each)">KO L</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="Draw: Draw or no result (0 pts each)">Draw</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="3W: 3 win in a row streak (+3 pts each)">3W</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="3L: 3 lose in a row streak (-3 pts each)">3L</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="No Win: No Win (eliminated) penalty (-10 pts each)">No Win</th>
                <th className="py-[10px] px-2 text-center whitespace-nowrap" title="Skip: Auto-detected Skipped Season penalty (-20% each)">Skip</th>
                <th className="py-[10px] px-2.5 text-center whitespace-nowrap" title="Point: Total net FCC points">Point</th>
                <th className="py-[10px] pl-2.5 pr-4 text-right whitespace-nowrap" title="Rating: Total Points ÷ Total Matches Played (2 decimal places)">Rating</th>
              </tr>
            )}
          </thead>

          <tbody key={`${format}-${snapshotValue}`} className={`divide-y ${dividerClass} ${seasonTransitionClass}`}>
            {rows.map((row) => {
              const isRank1 = row.rank === 1;
              const isRank2 = row.rank === 2;
              const isRank3 = row.rank === 3;
              const rankVariant = isSplitRed ? 'red' : isSplitBlue ? 'blue' : 'theme';
              const top3Class = getTop3RowClass(row.rank, rankVariant);
              const teamHex = row.team.primaryColor || '#D4AF37';

              const rankNumberText = row.isTied ? '=' : String(row.rank);
              const delta = showDelta ? row.rankDelta : null;
              const hasUp = delta !== null && delta !== undefined && delta > 0;
              const hasDown = delta !== null && delta !== undefined && delta < 0;

              const leftContrast = isTeamColorMode
                ? getBestContrastTextColor(
                    teamHex,
                    isPureSolidTheme ? 1 : 0.42,
                    surfaceHexForContrast
                  )
                : null;
              const rightContrast = isTeamColorMode
                ? getBestContrastTextColor(
                    teamHex,
                    isPureSolidTheme ? 1 : 0.16,
                    surfaceHexForContrast
                  )
                : null;
              const isLeftDarkText = leftContrast === '#0B0B0D';
              const isRightDarkText = rightContrast === '#0B0B0D';

              const rowBg = isTeamColorMode
                ? 'team-color-row'
                : isSplitBlue
                  ? isRank1
                    ? 'bg-[#102A5E] hover:bg-[#153575]'
                    : isRank2
                      ? 'bg-[#0C2048] hover:bg-[#112B5E]'
                      : isRank3
                        ? 'bg-[#0A1A3A] hover:bg-[#0F244F]'
                        : 'bg-[#071126] hover:bg-[#0D1E42]'
                  : isSplitRed
                    ? isRank1
                      ? 'bg-[#240E14] hover:bg-[rgba(185,45,70,0.2)]'
                      : isRank2
                        ? 'bg-[#1E0C11] hover:bg-[rgba(185,45,70,0.16)]'
                        : isRank3
                          ? 'bg-[#1B0B0F] hover:bg-[rgba(185,45,70,0.14)]'
                          : 'bg-[#180B0E] hover:bg-[rgba(185,45,70,0.14)]'
                    : isRank1
                      ? 'bg-[var(--site-accent-soft)] hover:brightness-105'
                      : isRank2
                        ? 'bg-[var(--site-row-alt)] hover:bg-[var(--site-row-hover)]'
                        : 'bg-transparent hover:bg-[var(--site-row-hover)]';

              // Neutral muted color for both MATCH and POINT (NO green/red on POINT!)
              const neutralMetricClass = isTeamColorMode
                ? isRightDarkText
                  ? isRank1
                    ? 'text-[#0B0B0D] font-bold'
                    : 'text-[#0B0B0D]/85 font-medium'
                  : isRank1
                    ? 'text-white font-bold'
                    : 'text-white/85 font-medium'
                : isSplitBlue || isSplitRed
                  ? isRank1
                    ? 'text-zinc-100 font-bold'
                    : 'text-zinc-300 font-medium'
                  : isRank1
                    ? 'text-[var(--site-text)] font-bold'
                    : 'text-[var(--site-text-secondary)] font-medium';

              // Primary highlighted RATING metric
              const ratingClass = isTeamColorMode
                ? isRightDarkText
                  ? isRank1
                    ? 'text-[#0B0B0D] font-extrabold'
                    : 'text-[#0B0B0D] font-bold'
                  : isRank1
                    ? 'text-white font-extrabold'
                    : 'text-white font-bold'
                : isSplitBlue
                  ? isRank1
                    ? 'text-[#93C5FD] font-extrabold'
                    : 'text-[#DBEAFE] font-bold'
                  : isSplitRed
                    ? isRank1
                      ? 'text-[#FDA4AF] font-extrabold'
                      : 'text-[#FDE2E7] font-bold'
                    : isRank1
                      ? 'text-[var(--site-accent-bright)] font-extrabold'
                      : 'text-[var(--site-text)] font-bold';

              const rankNumClass = isTeamColorMode
                ? isLeftDarkText
                  ? isRank1
                    ? 'text-[#0B0B0D] font-extrabold'
                    : 'text-[#0B0B0D] font-bold'
                  : isRank1
                    ? 'text-white font-extrabold'
                    : 'text-white font-bold'
                : isSplitBlue
                  ? isRank1
                    ? 'text-[#93C5FD] font-extrabold'
                    : 'text-white font-bold'
                  : isSplitRed
                    ? isRank1
                      ? 'text-[#FDA4AF] font-extrabold'
                      : 'text-white font-bold'
                    : isRank1
                      ? 'text-[var(--site-accent-bright)] font-extrabold'
                      : 'text-[var(--site-text)] font-bold';

              const teamNameTextClass = isTeamColorMode
                ? isLeftDarkText
                  ? 'text-[#0B0B0D]'
                  : 'text-white'
                : isSplitBlue || isSplitRed
                  ? 'text-white'
                  : 'text-[var(--site-text)]';

              const rowStyle: React.CSSProperties | undefined = isTeamColorMode
                ? ({
                    ['--team-color' as string]: teamHex,
                    ...(isRank1 ? { borderTop: `2px solid ${teamHex}` } : {}),
                  } as React.CSSProperties)
                : isRank1
                  ? { borderTop: `2px solid ${topAccentHex}` }
                  : undefined;

              const displayRating = formatRating(row.played > 0 ? row.points / row.played : 0);
              const cellPadY = isRank1 ? 'py-3.5 sm:py-4' : 'py-2.5 sm:py-3.5';

              const renderFullStat = (value: number, highlightClass?: string) => (
                <td
                  className={`px-2 py-1.5 text-center text-[13px] tabular-nums whitespace-nowrap ${
                    value === 0
                      ? isTeamColorMode
                        ? isRightDarkText
                          ? 'text-[#0B0B0D]/40 font-normal'
                          : 'text-white/40 font-normal'
                        : isSplitBlue || isSplitRed
                          ? 'text-zinc-500/70 font-normal'
                          : 'text-[var(--site-text-muted)] opacity-55 font-normal'
                      : highlightClass ||
                        (isTeamColorMode
                          ? isRightDarkText
                            ? 'text-[#0B0B0D]/90 font-medium'
                            : 'text-white/90 font-medium'
                          : isSplitBlue || isSplitRed
                            ? 'text-zinc-200 font-medium'
                            : 'text-[var(--site-text-secondary)] font-medium')
                  }`}
                >
                  {value === 0 ? '-' : value}
                </td>
              );

              const renderRankCellContent = () => (
                <div className="inline-grid grid-cols-[18px_9px_26px] items-center gap-x-[2px] tabular-nums whitespace-nowrap">
                  {/* Slot 1 (18px, centered): 01, 02, 03, or '=' for ties */}
                  <span
                    className={`text-center text-[12px] sm:text-sm leading-none tracking-tight ${rankNumClass}`}
                    title={row.isTied ? `Tied at rank ${row.rank}` : `Rank ${row.rank}`}
                  >
                    {rankNumberText}
                  </span>

                  {/* Slot 2 (9px, centered): movement arrow or empty reserved box */}
                  <span
                    className="flex items-center justify-center text-[7px] leading-none"
                    aria-hidden="true"
                  >
                    {hasUp ? (
                      <span className={isTeamColorMode && isLeftDarkText ? 'text-emerald-700' : 'text-emerald-400'}>▲</span>
                    ) : hasDown ? (
                      <span className={isTeamColorMode && isLeftDarkText ? 'text-rose-700' : 'text-rose-400'}>▼</span>
                    ) : null}
                  </span>

                  {/* Slot 3 (26px, left-aligned): [+1], [-1], or [-] */}
                  {hasUp ? (
                    <span
                      className={`text-left text-[9.5px] sm:text-[10.5px] font-medium tracking-[-0.02em] leading-none ${
                        isTeamColorMode && isLeftDarkText ? 'text-emerald-800' : 'text-emerald-400'
                      }`}
                      title={`Moved up ${delta}`}
                    >
                      [+{delta}]
                    </span>
                  ) : hasDown ? (
                    <span
                      className={`text-left text-[9.5px] sm:text-[10.5px] font-medium tracking-[-0.02em] leading-none ${
                        isTeamColorMode && isLeftDarkText ? 'text-rose-800' : 'text-rose-400'
                      }`}
                      title={`Moved down ${Math.abs(delta)}`}
                    >
                      [{delta}]
                    </span>
                  ) : (
                    <span
                      className={`text-left text-[9.5px] sm:text-[10.5px] font-medium tracking-[-0.02em] leading-none ${
                        isTeamColorMode
                          ? isLeftDarkText
                            ? 'text-[#0B0B0D]/60'
                            : 'text-white/60'
                          : 'text-zinc-500'
                      }`}
                      title="No ranking movement"
                    >
                      [-]
                    </span>
                  )}
                </div>
              );

              return (
                <tr
                  key={row.team.id}
                  style={rowStyle}
                  onClick={() => onSelectTeam(row.team.id)}
                  className={`${rowBg} ${top3Class} transition-all duration-150 cursor-pointer group`}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTeam(row.team.id);
                    }
                  }}
                >
                  {/* Rank (fixed 3-column grid: 18px 9px 26px) */}
                  <td
                    className={
                      viewMode === 'short'
                        ? `${cellPadY} px-0.5 sm:pl-6 sm:pr-2 whitespace-nowrap`
                        : `static ${isRank1 ? 'py-2.5' : 'py-1.5'} pl-3 pr-2 w-[78px] min-w-[78px] max-w-[78px] whitespace-nowrap`
                    }
                  >
                    {renderRankCellContent()}
                  </td>

                  {/* Team — Full Name ALWAYS visible (clean 2-line wrap on narrow mobile) */}
                  <td
                    className={
                      viewMode === 'short'
                        ? `${cellPadY} px-1 sm:px-4 min-w-0`
                        : `static ${isRank1 ? 'py-2.5' : 'py-1.5'} px-3 min-w-[168px] max-w-[230px] whitespace-nowrap`
                    }
                  >
                    <div
                      className={`flex items-center min-w-0 ${
                        viewMode === 'short' ? 'gap-1.5 sm:gap-3.5' : 'gap-2.5'
                      }`}
                    >
                      <div
                        className="rounded-md shrink-0 inline-flex items-center justify-center"
                        style={
                          isTeamColorMode
                            ? {
                                boxShadow: `0 0 0 1.5px color-mix(in srgb, ${teamHex} 85%, transparent), 0 0 12px -2px color-mix(in srgb, ${teamHex} 80%, transparent)`,
                              }
                            : undefined
                        }
                      >
                        <TeamCrest
                          team={row.team}
                          size={viewMode === 'short' ? 'md' : 'sm'}
                          className={viewMode === 'short' ? 'max-sm:w-6 max-sm:h-6' : 'shrink-0'}
                        />
                      </div>
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                        <span
                          className={`tracking-[-0.01em] transition-colors ${
                            isTeamColorMode
                              ? ''
                              : 'group-hover:text-[var(--site-accent-bright)]'
                          } ${teamNameTextClass} ${
                            isRank1 ? 'font-bold sm:font-extrabold' : 'font-semibold'
                          } ${
                            viewMode === 'short'
                              ? 'text-[12.5px] leading-tight sm:text-base line-clamp-2 sm:line-clamp-none sm:whitespace-nowrap break-words'
                              : 'text-[13px] sm:text-sm truncate'
                          }`}
                        >
                          {row.team.name}
                        </span>
                        {isTeamColorMode && (
                          <span
                            className="hidden sm:inline-block w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                            style={{ backgroundColor: teamHex }}
                            title={`Team color: ${teamHex}`}
                          />
                        )}
                      </div>
                    </div>
                  </td>

                  {viewMode === 'short' ? (
                    <>
                      {/* Short: Match | Point (neutral) | Rating (highlighted) */}
                      <td
                        className={`${cellPadY} px-1 sm:px-4 text-right text-[12px] sm:text-sm tabular-nums whitespace-nowrap ${neutralMetricClass}`}
                      >
                        {row.played}
                      </td>
                      <td
                        className={`${cellPadY} px-1 sm:px-4 text-right text-[11.5px] sm:text-sm tabular-nums whitespace-nowrap ${neutralMetricClass}`}
                      >
                        {formatSignedPoints(row.points)}
                      </td>
                      <td className={`${cellPadY} px-1 sm:pl-4 sm:pr-6 text-right whitespace-nowrap`}>
                        <div className="inline-flex items-center justify-end sm:gap-1.5">
                          <span className={`text-[12.5px] sm:text-base tabular-nums ${ratingClass}`}>
                            {displayRating}
                          </span>
                          <ChevronRight
                            className={`hidden sm:inline-block w-4 h-4 group-hover:translate-x-0.5 transition-all ${
                              isTeamColorMode
                                ? isRightDarkText
                                  ? 'text-[#0B0B0D]/55 group-hover:text-[#0B0B0D]'
                                  : 'text-white/60 group-hover:text-white'
                                : 'text-zinc-500 group-hover:text-white'
                            }`}
                          />
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      {/* Full: All FCC scoring categories in exact order */}
                      <td
                        className={`px-2 py-1.5 text-center text-[13px] tabular-nums whitespace-nowrap ${neutralMetricClass}`}
                      >
                        {row.played === 0 ? '-' : row.played}
                      </td>
                      {renderFullStat(
                        row.championships,
                        isTeamColorMode
                          ? isRightDarkText
                            ? 'text-[#0B0B0D] font-bold'
                            : 'text-[#F5D76E] font-semibold'
                          : isSplitBlue || isSplitRed
                            ? 'text-[#F5D76E] font-semibold'
                            : 'text-[var(--site-accent-bright)] font-semibold'
                      )}
                      {renderFullStat(
                        row.undefeatedChampionships,
                        isTeamColorMode
                          ? isRightDarkText
                            ? 'text-[#0B0B0D] font-semibold'
                            : 'text-[#F5D76E] font-medium'
                          : isSplitBlue || isSplitRed
                            ? 'text-[#F5D76E] font-medium'
                            : 'text-[var(--site-accent-bright)] font-medium'
                      )}
                      {renderFullStat(row.runnerUps)}
                      {renderFullStat(row.thirdPlaces)}
                      {renderFullStat(row.fourthPlaces)}
                      {renderFullStat(row.thirdGroupFinishes)}
                      {renderFullStat(row.fourthGroupFinishes)}
                      {renderFullStat(row.fifthGroupFinishes)}
                      {renderFullStat(row.sixthGroupFinishes)}
                      {renderFullStat(row.dnqCount)}
                      {renderFullStat(
                        row.groupWins,
                        isTeamColorMode
                          ? isRightDarkText
                            ? 'text-[#0B0B0D] font-medium'
                            : 'text-white font-medium'
                          : isSplitBlue || isSplitRed
                            ? 'text-zinc-100 font-medium'
                            : 'text-[var(--site-text)] font-medium'
                      )}
                      {renderFullStat(
                        row.knockoutWins,
                        isTeamColorMode
                          ? isRightDarkText
                            ? 'text-[#0B0B0D] font-semibold'
                            : 'text-white font-semibold'
                          : isSplitBlue || isSplitRed
                            ? 'text-zinc-100 font-semibold'
                            : 'text-[var(--site-text)] font-semibold'
                      )}
                      {renderFullStat(row.groupLosses)}
                      {renderFullStat(row.knockoutLosses)}
                      {renderFullStat(row.drawOrNr)}
                      {renderFullStat(row.streak3Wins)}
                      {renderFullStat(row.streak3Losses)}
                      {renderFullStat(row.noWinEliminatedCount)}
                      {renderFullStat(row.tournamentsSkipped)}
                      <td
                        className={`px-2.5 py-1.5 text-center text-[13px] tabular-nums whitespace-nowrap ${neutralMetricClass}`}
                      >
                        {formatSignedPoints(row.points)}
                      </td>
                      <td className="pl-2.5 pr-4 py-1.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <span className={`text-[15px] tabular-nums ${ratingClass}`}>
                            {displayRating}
                          </span>
                          <ChevronRight
                            className={`w-3.5 h-3.5 group-hover:translate-x-0.5 transition-all ${
                              isTeamColorMode
                                ? isRightDarkText
                                  ? 'text-[#0B0B0D]/55 group-hover:text-[#0B0B0D]'
                                  : 'text-white/60 group-hover:text-white'
                                : 'text-zinc-500 group-hover:text-white'
                            }`}
                          />
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

          <div className={`px-5 sm:px-6 py-3 rounded-b-[var(--site-card-radius)] flex flex-wrap items-center justify-between gap-2 text-xs ${footerClass}`}>
            <span>
              Rating = Total Points ÷ Total Matches Played · Tiebreakers: Higher Point, then more Match
            </span>
            <span>Select any team to view complete history</span>
          </div>
        </>
      )}
    </div>
  );
}

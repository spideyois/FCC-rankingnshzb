import { ChevronRight, Info } from 'lucide-react';
import type { StatRecordResult } from '../engine/statsCategoryEngine';
import { getBestContrastTextColor } from '../storage/themePrefs';
import type { RankingViewMode } from '../types/fcc';
import { TeamCrest } from './TeamCrest';
import { getTop3RowClass } from './useSeasonTransition';

interface StatRecordsTableProps {
  result: StatRecordResult;
  viewMode: RankingViewMode;
  isBig: boolean;
  isTeamColorMode: boolean;
  isPureSolidTheme?: boolean;
  seasonTransitionClass: string;
  transitionKey: string;
  entityLabel: 'Team' | 'Player';
  onSelectEntity?: (entityId: string) => void;
}

export function StatRecordsTable({
  result,
  viewMode,
  isBig,
  isTeamColorMode,
  isPureSolidTheme = false,
  seasonTransitionClass,
  transitionKey,
  entityLabel,
  onSelectEntity,
}: StatRecordsTableProps) {
  const theadRowClass = isBig
    ? 'bg-[#0D214A] text-blue-200/80 border-b border-[#1E40AF]'
    : 'bg-[#210D12] text-rose-100/75 border-b border-[#5C1D28]';
  const dividerClass = isBig ? 'divide-[#162C5B]' : 'divide-[rgba(185,45,70,0.22)]';
  const surfaceHexForContrast = isBig ? '#071126' : '#180B0E';
  const rankVariant = isBig ? 'blue' : 'red';
  const footerClass = isBig
    ? 'bg-[#0A1836] border-t border-[#1E3A8A] text-blue-200/75'
    : 'bg-[#14090C] border-t border-[#5C1D28]/80 text-rose-100/65';

  if (result.unavailableReason) {
    return (
      <div className="px-5 py-12 text-center">
        <Info className={`w-8 h-8 mx-auto mb-3 ${isBig ? 'text-[#60A5FA]' : 'text-[#DC2646]'}`} />
        <h3 className="text-sm sm:text-base font-bold text-white">{result.title}</h3>
        <p className="text-xs sm:text-sm text-zinc-300 mt-1.5 max-w-md mx-auto leading-relaxed">
          {result.unavailableReason}
        </p>
      </div>
    );
  }

  if (result.rows.length === 0) {
    return (
      <div className="px-5 py-12 text-center">
        <Info className="w-8 h-8 text-[#D4AF37]/80 mx-auto mb-3" />
        <h3 className="text-sm sm:text-base font-bold text-white">No Qualifying Records</h3>
        <p className="text-xs sm:text-sm text-zinc-300 mt-1.5 max-w-md mx-auto">
          {result.requirementNote ?? 'No recorded data matches this category and season filter yet.'}
        </p>
      </div>
    );
  }

  return (
    <>
      {result.requirementNote && (
        <div
          className={`px-3 sm:px-6 py-2 text-[10.5px] sm:text-[11px] flex items-center gap-1.5 border-b ${
            isBig
              ? 'bg-[#091836] border-[#1E3A8A]/70 text-blue-200/80'
              : 'bg-[#1E0C11] border-[#5C1D28]/70 text-rose-100/75'
          }`}
        >
          <Info className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
          <span>{result.requirementNote}</span>
        </div>
      )}

      <div
        className={
          viewMode === 'short'
            ? 'overflow-x-hidden px-1.5 sm:px-2'
            : 'overflow-x-auto [-webkit-overflow-scrolling:touch]'
        }
      >
        <table
          className={`theme-ranking-table w-full text-left font-sans ${
            viewMode === 'full' ? 'min-w-[560px]' : 'is-short-mode table-fixed'
          }`}
        >
          {viewMode === 'short' && (
            <colgroup>
              <col className="w-[54px] sm:w-[76px]" />
              <col />
              <col className="w-[82px] sm:w-[132px]" />
            </colgroup>
          )}
          <thead>
            {viewMode === 'short' ? (
              <tr className={`text-[11px] font-medium ${theadRowClass}`}>
                <th className="py-[10px] pl-2 sm:pl-5 pr-1 text-left">Rank</th>
                <th className="py-[10px] px-2 sm:px-4">{entityLabel}</th>
                <th className="py-[10px] pl-2 pr-2.5 sm:pr-6 text-right whitespace-nowrap">
                  {result.primaryHeader}
                </th>
              </tr>
            ) : (
              <tr className={`text-[11px] font-medium ${theadRowClass}`}>
                <th className="py-[10px] pl-3 sm:pl-5 pr-2 w-[64px] text-left whitespace-nowrap">Rank</th>
                <th className="py-[10px] px-3 min-w-[168px] whitespace-nowrap">{entityLabel}</th>
                {result.extraHeaders.map((h) => (
                  <th key={h} className="py-[10px] px-2.5 text-center whitespace-nowrap">
                    {h}
                  </th>
                ))}
                <th className="py-[10px] pl-2.5 pr-4 sm:pr-6 text-right whitespace-nowrap">
                  {result.primaryHeader}
                </th>
              </tr>
            )}
          </thead>

          <tbody key={transitionKey} className={`divide-y ${dividerClass} ${seasonTransitionClass}`}>
            {result.rows.map((row) => {
              const isRank1 = row.rank === 1;
              const isRank2 = row.rank === 2;
              const isRank3 = row.rank === 3;
              const top3Class = getTop3RowClass(row.rank, rankVariant);
              const colorHex = row.colorHex || '#D4AF37';

              const leftContrast = isTeamColorMode
                ? getBestContrastTextColor(
                    colorHex,
                    isPureSolidTheme ? 1 : 0.42,
                    surfaceHexForContrast
                  )
                : null;
              const rightContrast = isTeamColorMode
                ? getBestContrastTextColor(
                    colorHex,
                    isPureSolidTheme ? 1 : 0.16,
                    surfaceHexForContrast
                  )
                : null;
              const isLeftDarkText = leftContrast === '#0B0B0D';
              const isRightDarkText = rightContrast === '#0B0B0D';

              const rowBg = isTeamColorMode
                ? 'team-color-row'
                : isBig
                  ? isRank1
                    ? 'bg-[#102A5E] hover:bg-[#153575]'
                    : isRank2
                      ? 'bg-[#0C2048] hover:bg-[#112B5E]'
                      : isRank3
                        ? 'bg-[#0A1A3A] hover:bg-[#0F244F]'
                        : 'bg-[#071126] hover:bg-[#0D1E42]'
                  : isRank1
                    ? 'bg-[#240E14] hover:bg-[rgba(185,45,70,0.2)]'
                    : isRank2
                      ? 'bg-[#1E0C11] hover:bg-[rgba(185,45,70,0.16)]'
                      : isRank3
                        ? 'bg-[#1B0B0F] hover:bg-[rgba(185,45,70,0.14)]'
                        : 'bg-[#180B0E] hover:bg-[rgba(185,45,70,0.14)]';

              const rowStyle: React.CSSProperties | undefined = isTeamColorMode
                ? ({
                    ['--team-color' as string]: colorHex,
                    ...(isRank1 ? { borderTop: `2px solid ${colorHex}` } : {}),
                  } as React.CSSProperties)
                : isRank1
                  ? { borderTop: `2px solid ${isBig ? '#3B82F6' : '#B91C3C'}` }
                  : undefined;

              const nameCls = isTeamColorMode
                ? isLeftDarkText
                  ? 'text-[#0B0B0D]'
                  : 'text-white'
                : 'text-white';

              const subCls = isTeamColorMode
                ? isLeftDarkText
                  ? 'text-[#0B0B0D]/70'
                  : 'text-white/75'
                : 'text-zinc-400';

              const primaryCls = isTeamColorMode
                ? isRightDarkText
                  ? 'text-[#0B0B0D] font-extrabold'
                  : 'text-white font-extrabold'
                : isBig
                  ? isRank1
                    ? 'text-[#93C5FD] font-extrabold'
                    : 'text-[#DBEAFE] font-bold'
                  : isRank1
                    ? 'text-[#FDA4AF] font-extrabold'
                    : 'text-[#FDE2E7] font-bold';

              const extraCls = isTeamColorMode
                ? isRightDarkText
                  ? 'text-[#0B0B0D]/85'
                  : 'text-white/85'
                : 'text-zinc-200';

              const cellPadY = isRank1 ? 'py-3 sm:py-3.5' : 'py-2.5 sm:py-3';

              return (
                <tr
                  key={`${row.entityId}-${row.subtitle ?? ''}`}
                  style={rowStyle}
                  onClick={() => onSelectEntity?.(row.entityId)}
                  className={`${rowBg} ${top3Class} transition-all duration-150 ${
                    onSelectEntity ? 'cursor-pointer group' : ''
                  }`}
                >
                  <td className={`${cellPadY} pl-2.5 sm:pl-5 pr-1 whitespace-nowrap`}>
                    <span
                      className={`text-[12.5px] sm:text-sm tabular-nums ${
                        isTeamColorMode
                          ? isLeftDarkText
                            ? 'text-[#0B0B0D] font-extrabold'
                            : 'text-white font-extrabold'
                          : isRank1
                            ? 'text-[#F5D76E] font-extrabold'
                            : 'text-white font-bold'
                      }`}
                    >
                      {row.isTied ? '=' : row.rank}
                    </span>
                  </td>

                  <td className={`${cellPadY} px-2 sm:px-4 min-w-0`}>
                    <div className="flex items-center gap-2 min-w-0">
                      {row.teamObj && (
                        <div
                          className="rounded-md shrink-0 inline-flex"
                          style={
                            isTeamColorMode
                              ? {
                                  boxShadow: `0 0 0 1.5px color-mix(in srgb, ${colorHex} 85%, transparent)`,
                                }
                              : undefined
                          }
                        >
                          <TeamCrest team={row.teamObj} size="sm" className="max-sm:w-6 max-sm:h-6 shrink-0" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div
                          className={`truncate tracking-[-0.01em] ${nameCls} ${
                            isRank1 ? 'font-bold sm:font-extrabold' : 'font-semibold'
                          } text-[12.5px] sm:text-[15px]`}
                        >
                          {row.entityName}
                        </div>
                        {row.subtitle && (
                          <div className={`text-[10px] sm:text-[11px] truncate ${subCls}`}>
                            {row.subtitle}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  {viewMode === 'full' &&
                    row.extraValues.map((val, i) => (
                      <td
                        key={`${result.extraHeaders[i] ?? i}`}
                        className={`${cellPadY} px-2.5 text-center text-[12px] sm:text-[13px] font-medium tabular-nums whitespace-nowrap ${extraCls}`}
                      >
                        {val}
                      </td>
                    ))}

                  <td className={`${cellPadY} pl-2 pr-2.5 sm:pr-6 text-right whitespace-nowrap`}>
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <span className={`text-[13px] sm:text-base tabular-nums ${primaryCls}`}>
                        {row.primaryValueDisplay}
                      </span>
                      {onSelectEntity && (
                        <ChevronRight
                          className={`hidden sm:inline-block w-4 h-4 group-hover:translate-x-0.5 transition-transform ${
                            isTeamColorMode
                              ? isRightDarkText
                                ? 'text-[#0B0B0D]/55'
                                : 'text-white/60'
                              : 'text-zinc-500 group-hover:text-white'
                          }`}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className={`px-4 sm:px-6 py-2.5 rounded-b-[var(--site-card-radius)] flex flex-wrap items-center justify-between gap-2 text-[11px] ${footerClass}`}>
        <span>{result.group} · {result.title}</span>
        <span>{result.rows.length} {entityLabel}{result.rows.length === 1 ? '' : 's'}</span>
      </div>
    </>
  );
}

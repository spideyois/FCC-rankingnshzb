import { ChevronRight, Flame, Trophy } from 'lucide-react';
import { TeamRankingStats } from '../types/fcc';
import { TeamCrest } from './TeamCrest';

interface TeamRankingInsightsProps {
  rows: TeamRankingStats[];
  formatLabel: string;
  snapshotLabel: string;
  onSelectTeam: (teamId: string) => void;
}

export function TeamRankingInsights({
  rows,
  formatLabel,
  snapshotLabel,
  onSelectTeam,
}: TeamRankingInsightsProps) {
  if (rows.length === 0) return null;

  return (
    <section className="pt-10 border-t border-[var(--site-border)]" aria-labelledby="insights-heading">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
        <div>
          <h2
            id="insights-heading"
            className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--site-text)]"
          >
            Team Ranking Insights
          </h2>
          <p className="text-sm text-[var(--site-text-muted)] mt-1">
            Detailed achievements, win rates, active streaks, and tournament performance history for {formatLabel} ({snapshotLabel}).
          </p>
        </div>
      </div>

      <div className="theme-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="theme-ranking-table w-full text-left min-w-[920px]">
            <thead>
              <tr className="bg-[var(--site-surface-alt)] text-[var(--site-accent-bright)] text-[11px] font-semibold tracking-[0.06em] uppercase border-b border-[var(--site-border)]">
                <th className="py-3.5 pl-6 pr-4 min-w-[230px]">Team</th>
                <th className="py-3.5 px-3 text-right">Tournaments</th>
                <th className="py-3.5 px-3 text-right">Championships</th>
                <th className="py-3.5 px-3 text-right">Runner-up</th>
                <th className="py-3.5 px-3 text-right">Win %</th>
                <th className="py-3.5 px-3 text-center">Win Streak</th>
                <th className="py-3.5 px-3 text-center">Loss Streak</th>
                <th className="py-3.5 px-4">Highest Finish</th>
                <th className="py-3.5 pl-3 pr-6 text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--site-border-subtle)]">
              {rows.map((row) => (
                <tr
                  key={row.team.id}
                  onClick={() => onSelectTeam(row.team.id)}
                  className="hover:bg-[var(--site-row-hover)] transition-colors cursor-pointer group"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTeam(row.team.id);
                    }
                  }}
                >
                  <td className="py-3.5 pl-6 pr-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <TeamCrest team={row.team} size="sm" />
                      <span className="text-sm font-semibold text-[var(--site-text)] group-hover:text-[var(--site-accent-bright)] transition-colors whitespace-nowrap">
                        {row.team.name}
                      </span>
                    </div>
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono text-sm text-[var(--site-text-secondary)] tabular-nums whitespace-nowrap">
                    {row.tournamentsParticipated}
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono text-sm tabular-nums whitespace-nowrap">
                    {row.championships > 0 ? (
                      <span className="inline-flex items-center gap-1.5 font-bold text-[var(--site-accent-bright)]">
                        <Trophy className="w-3.5 h-3.5 text-[var(--site-accent)]" />
                        {row.championships}
                      </span>
                    ) : (
                      <span className="text-[var(--site-text-muted)]">0</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono text-sm text-[var(--site-text-secondary)] tabular-nums whitespace-nowrap">
                    {row.runnerUps}
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono text-sm font-semibold text-[var(--site-text)] tabular-nums whitespace-nowrap">
                    {row.winPercentage.toFixed(1)}%
                  </td>

                  <td className="py-3.5 px-3 text-center font-mono text-sm tabular-nums whitespace-nowrap">
                    {row.currentWinStreak > 0 ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
                        <Flame className="w-3.5 h-3.5" />
                        {row.currentWinStreak}W
                      </span>
                    ) : (
                      <span className="text-[var(--site-text-muted)] opacity-60">0</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 text-center font-mono text-sm tabular-nums whitespace-nowrap">
                    {row.currentLossStreak > 0 ? (
                      <span className="font-semibold text-rose-500">
                        {row.currentLossStreak}L
                      </span>
                    ) : (
                      <span className="text-[var(--site-text-muted)] opacity-60">0</span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 text-sm text-[var(--site-text-secondary)] whitespace-nowrap">
                    {row.highestFinishLabel}
                  </td>

                  <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--site-accent)] group-hover:text-[var(--site-accent-bright)] transition-colors">
                      Details
                      <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

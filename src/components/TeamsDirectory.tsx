import { useMemo } from 'react';
import { Award, ChevronRight, Trophy } from 'lucide-react';
import { calculateFCCRankings, formatRating, formatSignedPoints } from '../engine/rankingEngine';
import { hexToRgba } from '../storage/themePrefs';
import { FCCDatabase } from '../types/fcc';
import { TeamCrest } from './TeamCrest';

interface TeamsDirectoryProps {
  db: FCCDatabase;
  onSelectTeam: (teamId: string) => void;
}

export function TeamsDirectory({ db, onSelectTeam }: TeamsDirectoryProps) {
  const bigRankings = useMemo(() => calculateFCCRankings(db, 'BIG', 'LATEST'), [db]);
  const miniRankings = useMemo(() => calculateFCCRankings(db, 'MINI', 'LATEST'), [db]);
  const combinedRankings = useMemo(() => calculateFCCRankings(db, 'COMBINED', 'LATEST'), [db]);

  const bigMap = useMemo(() => new Map(bigRankings.rows.map((r) => [r.team.id, r])), [bigRankings]);
  const miniMap = useMemo(() => new Map(miniRankings.rows.map((r) => [r.team.id, r])), [miniRankings]);
  const combinedMap = useMemo(
    () => new Map(combinedRankings.rows.map((r) => [r.team.id, r])),
    [combinedRankings]
  );

  const sortedTeams = useMemo(() => {
    return [...db.teams].sort((a, b) => {
      const rA = combinedMap.get(a.id)?.rank ?? 999;
      const rB = combinedMap.get(b.id)?.rank ?? 999;
      if (rA !== rB) return rA - rB;
      return a.name.localeCompare(b.name);
    });
  }, [db.teams, combinedMap]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--site-border)] pb-5">
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--site-text)]">
          Teams
        </h2>
        <p className="text-sm text-[var(--site-text-muted)] mt-1">
          Every registered FCC franchise styled with its custom Team Theme Color. Select any card for complete history and stats.
        </p>
      </div>

      {sortedTeams.length === 0 ? (
        <div className="theme-card p-12 text-center text-sm text-[var(--site-text-muted)]">
          No teams registered yet. Add teams inside the Admin Panel.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {sortedTeams.map((team) => {
            const big = bigMap.get(team.id);
            const mini = miniMap.get(team.id);
            const combined = combinedMap.get(team.id);
            const accentHex = team.primaryColor || '#D4AF37';

            return (
              <button
                key={team.id}
                type="button"
                onClick={() => onSelectTeam(team.id)}
                className="theme-card text-left overflow-hidden transition-all duration-150 flex flex-col justify-between group hover:brightness-105"
                style={{
                  borderColor: hexToRgba(accentHex, 0.55),
                }}
              >
                {/* Top Team Theme Color accent bar */}
                <div className="h-1.5 w-full" style={{ backgroundColor: accentHex }} />

                <div className="p-5 flex-1 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <TeamCrest team={team} size="lg" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-[var(--site-text-muted)] flex-wrap">
                            <span
                              className="inline-flex items-center gap-1 font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--site-surface-alt)] text-[var(--site-text)] border border-[var(--site-border-subtle)]"
                            >
                              {combined ? `#${combined.rank}` : 'Unranked'}
                            </span>
                            <span className="font-mono">{team.shortCode}</span>
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/20"
                              style={{ backgroundColor: accentHex }}
                              title={`Team Theme Color: ${accentHex}`}
                            />
                          </div>
                          <h3 className="text-lg font-bold text-[var(--site-text)] group-hover:text-[var(--site-accent-bright)] transition-colors mt-1 leading-snug">
                            {team.name}
                          </h3>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--site-text-muted)] group-hover:text-[var(--site-text)] shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" />
                    </div>

                    {team.description && (
                      <p className="text-xs text-[var(--site-text-muted)] mt-3 line-clamp-2">{team.description}</p>
                    )}

                    {/* Primary Combined Metrics: Rating | Point | Match */}
                    <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-[var(--site-border-subtle)] tabular-nums">
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-[var(--site-text-muted)]">Rating</div>
                        <div className="font-mono text-lg font-extrabold text-[var(--site-accent-bright)] mt-0.5">
                          {combined && combined.played > 0 ? formatRating(combined.rating) : '0.00'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-[var(--site-text-muted)]">Point</div>
                        <div className="font-mono text-lg font-bold text-[var(--site-text-secondary)] mt-0.5">
                          {combined ? formatSignedPoints(combined.points) : '0'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-[var(--site-text-muted)]">Match</div>
                        <div className="font-mono text-lg font-bold text-[var(--site-text)] mt-0.5">
                          {combined?.played ?? 0}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer: Titles (Champions / Runner-up) + Format Snapshot */}
                  <div className="space-y-2.5 pt-3 border-t border-[var(--site-border-subtle)] text-xs tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--site-accent-bright)]">
                        <Trophy className="w-3.5 h-3.5 text-[var(--site-accent)]" />
                        {combined?.championships ?? 0} Champions
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[var(--site-text-secondary)]">
                        <Award className="w-3.5 h-3.5 text-[var(--site-text-muted)]" />
                        {combined?.runnerUps ?? 0} Runner-up
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--site-text-muted)]">
                      <span>
                        BIG: <strong className="font-mono text-blue-500">{big && big.played > 0 ? formatRating(big.rating) : '—'}</strong>
                      </span>
                      <span>
                        MINI: <strong className="font-mono text-rose-500">{mini && mini.played > 0 ? formatRating(mini.rating) : '—'}</strong>
                      </span>
                      <span>
                        {combined ? `${combined.won}W · ${combined.lost}L` : '0W · 0L'}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import {
  calculateTournamentEntryBreakdown,
  formatRating,
  formatSignedPoints,
} from '../engine/rankingEngine';
import {
  FINAL_STANDING_OPTIONS,
  FinalStandingOption,
  QualificationStatus,
} from '../types/fcc';

export function RulesView() {
  // Interactive Sandbox Rating Calculator (never mutates saved data)
  const [sbStanding, setSbStanding] = useState<FinalStandingOption>('champion');
  const [sbUndefeated, setSbUndefeated] = useState(false);
  const [sbQual, setSbQual] = useState<QualificationStatus>('qualified');
  const [sbGrpWin, setSbGrpWin] = useState(3);
  const [sbKoWin, setSbKoWin] = useState(2);
  const [sbGrpLose, setSbGrpLose] = useState(1);
  const [sbKoLose, setSbKoLose] = useState(0);
  const [sbDraw, setSbDraw] = useState(0);
  const [sbStreakW, setSbStreakW] = useState(1);
  const [sbStreakL, setSbStreakL] = useState(0);
  const [sbNoWin, setSbNoWin] = useState(false);
  const [sbSkipped, setSbSkipped] = useState(0);

  const sandbox = useMemo(() => {
    const bd = calculateTournamentEntryBreakdown({
      finalStanding: sbStanding,
      isUndefeated: sbStanding === 'champion' ? sbUndefeated : false,
      qualificationStatus: sbQual,
      grpWin: sbGrpWin,
      knockoutWin: sbKoWin,
      grpLose: sbGrpLose,
      knockoutLose: sbKoLose,
      draw: sbDraw,
      streak3Win: sbStreakW,
      streak3Lose: sbStreakL,
      noWinEliminated: sbNoWin,
    });
    let adjustedPoints = bd.totalPoints;
    for (let i = 0; i < sbSkipped; i++) {
      adjustedPoints -= Math.abs(adjustedPoints) * 0.2;
    }
    const rating = bd.totalMatches > 0 ? adjustedPoints / bd.totalMatches : 0;
    return { ...bd, adjustedPoints, rating };
  }, [
    sbStanding,
    sbUndefeated,
    sbQual,
    sbGrpWin,
    sbKoWin,
    sbGrpLose,
    sbKoLose,
    sbDraw,
    sbStreakW,
    sbStreakL,
    sbNoWin,
    sbSkipped,
  ]);

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="border-b border-[var(--site-border)] pb-5">
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--site-text)]">
          Rules
        </h2>
        <p className="text-sm text-[var(--site-text-muted)] mt-1">
          Official FCC Team Ranking rules and a sandbox Rating Calculator that never modifies saved league data.
        </p>
      </div>

      {/* Formula Highlight */}
      <div className="theme-card p-6 sm:p-8">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--site-accent)]">
          Core Ranking Formula
        </div>
        <div className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--site-accent-bright)] mt-2">
          Team Rating = Total Points ÷ Total Matches Played
        </div>
        <p className="text-sm text-[var(--site-text-secondary)] mt-3 max-w-3xl leading-relaxed">
          Teams are ranked by highest Rating (rounded to 2 decimal places; <span className="font-mono text-[var(--site-text)]">0.00</span> if 0 matches).
          Tie-breakers: higher <strong className="text-[var(--site-text)]">Point</strong>, then more <strong className="text-[var(--site-text)]">Match</strong> played.
          COMBINED ratings recompute from combined points and combined matches, never by adding BIG and MINI ratings.
        </p>
      </div>

      {/* Official Scoring Reference Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="theme-card overflow-hidden">
          <div className="px-5 py-3.5 bg-[var(--site-surface-alt)] border-b border-[var(--site-border-subtle)]">
            <h3 className="text-sm font-bold text-[var(--site-accent-bright)]">
              1. Final Standings Points &amp; Qualification
            </h3>
            <p className="text-xs text-[var(--site-text-muted)] mt-0.5">
              Qualification Status stacks independently with Final Standing.
            </p>
          </div>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-[var(--site-border-subtle)]">
              {FINAL_STANDING_OPTIONS.map((item) => (
                <tr key={item.value}>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">{item.label}</td>
                  <td
                    className={`py-2.5 px-5 text-right font-mono font-semibold tabular-nums ${
                      item.points > 0
                        ? 'text-emerald-500'
                        : item.points < 0
                          ? 'text-rose-500'
                          : 'text-[var(--site-text-muted)]'
                    }`}
                  >
                    {formatSignedPoints(item.points)}
                  </td>
                </tr>
              ))}
              <tr className="bg-[var(--site-accent-soft)]">
                <td className="py-2.5 px-5 text-[var(--site-accent-bright)] font-medium">
                  Undefeated Champion Bonus
                </td>
                <td className="py-2.5 px-5 text-right font-mono font-bold text-emerald-500 tabular-nums">
                  +10
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">Qualified</td>
                <td className="py-2.5 px-5 text-right font-mono font-semibold text-[var(--site-text-muted)] tabular-nums">
                  0
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">Didn't qualify (independent)</td>
                <td className="py-2.5 px-5 text-right font-mono font-semibold text-rose-500 tabular-nums">
                  -5
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="space-y-6">
          <div className="theme-card overflow-hidden">
            <div className="px-5 py-3.5 bg-[var(--site-surface-alt)] border-b border-[var(--site-border-subtle)]">
              <h3 className="text-sm font-bold text-[var(--site-accent-bright)]">
                2. Match Results Points
              </h3>
              <p className="text-xs text-[var(--site-text-muted)] mt-0.5">All 5 counts add toward Total Matches Played.</p>
            </div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-[var(--site-border-subtle)]">
                <tr>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">Grp Win</td>
                  <td className="py-2.5 px-5 text-right font-mono font-semibold text-emerald-500 tabular-nums">+5</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">Knockout win</td>
                  <td className="py-2.5 px-5 text-right font-mono font-semibold text-emerald-500 tabular-nums">+10</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">Grp lose</td>
                  <td className="py-2.5 px-5 text-right font-mono font-semibold text-rose-500 tabular-nums">-3</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">Knockout lose</td>
                  <td className="py-2.5 px-5 text-right font-mono font-semibold text-rose-500 tabular-nums">-3</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">Draw</td>
                  <td className="py-2.5 px-5 text-right font-mono font-semibold text-[var(--site-text-muted)] tabular-nums">0</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="theme-card overflow-hidden">
            <div className="px-5 py-3.5 bg-[var(--site-surface-alt)] border-b border-[var(--site-border-subtle)]">
              <h3 className="text-sm font-bold text-[var(--site-accent-bright)]">
                3. Streaks, Bonuses &amp; Skipped Season
              </h3>
            </div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-[var(--site-border-subtle)]">
                <tr>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">3 win in a row</td>
                  <td className="py-2.5 px-5 text-right font-mono font-semibold text-emerald-500 tabular-nums">+3</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">3 lose in a row</td>
                  <td className="py-2.5 px-5 text-right font-mono font-semibold text-rose-500 tabular-nums">-3</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">No Win (eliminated)</td>
                  <td className="py-2.5 px-5 text-right font-mono font-semibold text-rose-500 tabular-nums">-10</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 text-[var(--site-text-secondary)]">Skipped Season (auto after joining)</td>
                  <td className="py-2.5 px-5 text-right font-mono font-semibold text-rose-500 tabular-nums">-20%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Official Bowling Ranking Rules (Big Format) */}
      <div className="theme-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 bg-[var(--site-surface-alt)] border-b border-[var(--site-border-subtle)]">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--site-accent)]">
            Official Bowling Ranking Rules (Big Format)
          </div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--site-accent-bright)] mt-1">
            Bowling Rating = Total Bowling Points ÷ Total Bowling Innings
          </div>
          <p className="text-xs text-[var(--site-text-muted)] mt-1">
            Minimum innings eligibility automatically matches FCC Batting Ranking rules (S-1: 3 · S-2 to S-7: 5 · S-8+: 10).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--site-border-subtle)] text-sm">
          <div>
            <div className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--site-accent-bright)] bg-[var(--site-surface-alt)]/50 border-b border-[var(--site-border-subtle)]">
              Base &amp; Special Bonuses
            </div>
            <table className="w-full">
              <tbody className="divide-y divide-[var(--site-border-subtle)] tabular-nums">
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">Each Wicket</td><td className="py-2 px-5 text-right font-mono font-semibold text-emerald-500">+10</td></tr>
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">Hat-trick</td><td className="py-2 px-5 text-right font-mono font-semibold text-emerald-500">+10</td></tr>
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">Maiden Over</td><td className="py-2 px-5 text-right font-mono font-semibold text-emerald-500">+3</td></tr>
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">Skipped Season</td><td className="py-2 px-5 text-right font-mono font-semibold text-rose-500">-20%</td></tr>
              </tbody>
            </table>
          </div>

          <div>
            <div className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--site-accent-bright)] bg-[var(--site-surface-alt)]/50 border-b border-[var(--site-border-subtle)]">
              Innings Milestones (Final Replaces Normal)
            </div>
            <table className="w-full">
              <tbody className="divide-y divide-[var(--site-border-subtle)] tabular-nums">
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">3W Normal / Final</td><td className="py-2 px-5 text-right font-mono font-semibold text-emerald-500">+5 / +10</td></tr>
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">4W Normal / Final</td><td className="py-2 px-5 text-right font-mono font-semibold text-emerald-500">+10 / +15</td></tr>
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">5W Normal / Final</td><td className="py-2 px-5 text-right font-mono font-semibold text-emerald-500">+20 / +25</td></tr>
              </tbody>
            </table>
          </div>

          <div>
            <div className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--site-accent-bright)] bg-[var(--site-surface-alt)]/50 border-b border-[var(--site-border-subtle)]">
              Career Economy (Min 3.0 Overs)
            </div>
            <table className="w-full">
              <tbody className="divide-y divide-[var(--site-border-subtle)] tabular-nums">
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">≤ 6.00</td><td className="py-2 px-5 text-right font-mono font-semibold text-emerald-500">+10</td></tr>
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">6.01 – 7.99</td><td className="py-2 px-5 text-right font-mono font-semibold text-emerald-500">+7</td></tr>
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">8.00 – 9.99</td><td className="py-2 px-5 text-right font-mono font-semibold text-emerald-500">+3</td></tr>
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">10.00 – 15.00</td><td className="py-2 px-5 text-right font-mono font-semibold text-rose-500">-3</td></tr>
                <tr><td className="py-2 px-5 text-[var(--site-text-secondary)]">&gt; 15.00</td><td className="py-2 px-5 text-right font-mono font-semibold text-rose-500">-5</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Official All-rounder Ranking Rules */}
      <div className="theme-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 bg-[var(--site-surface-alt)] border-b border-[var(--site-border-subtle)]">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--site-accent)]">
            Official All-rounder Ranking Rules
          </div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--site-accent-bright)] mt-1">
            All-rounder Rating = Batting Rating × Bowling Rating
          </div>
          <p className="text-xs text-[var(--site-text-muted)] mt-1">
            Calculated live from the existing FCC Batting Rating and FCC Bowling Rating separately for BIG and MINI formats.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--site-border-subtle)] text-sm">
          <div className="p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--site-accent-bright)] mb-1.5">
              Qualification
            </div>
            <p className="text-xs text-[var(--site-text-secondary)] leading-relaxed">
              Players must have positive (&gt; 0) Batting and Bowling Ratings and meet the minimum combined <strong className="text-[var(--site-text)]">Total Innings (Batting + Bowling)</strong> requirement. Innings are not checked separately.
            </p>
          </div>
          <div className="p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--site-accent-bright)] mb-1.5">
              Ranking &amp; Tie-Breaking
            </div>
            <p className="text-xs text-[var(--site-text-secondary)] leading-relaxed">
              Ranked descending by All-rounder Rating. Ties break by higher sum of Batting + Bowling Ratings, higher combined points, then alphabetically by name.
            </p>
          </div>
          <div className="p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--site-accent-bright)] mb-1.5">
              Display Modes
            </div>
            <p className="text-xs text-[var(--site-text-secondary)] leading-relaxed">
              Short View shows Rank, Move, Player Name, and All-rounder Rating. Full View adds Batting Rating and Bowling Rating. Supports both Career and Season-wise filters.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Sandbox Rating Calculator */}
      <div className="theme-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 bg-[var(--site-surface-alt)] border-b border-[var(--site-border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[var(--site-accent-bright)] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[var(--site-accent)]" />
              Sandbox Rating Calculator
            </h3>
            <p className="text-xs text-[var(--site-text-muted)] mt-0.5">
              Test any scenario safely — values here are never saved to the leaderboard.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--site-text-secondary)] mb-1.5">Final Standing</label>
              <select
                value={sbStanding}
                onChange={(e) => {
                  const v = e.target.value as FinalStandingOption;
                  setSbStanding(v);
                  if (v !== 'champion') setSbUndefeated(false);
                }}
                className="theme-control w-full h-10 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)]"
              >
                {FINAL_STANDING_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label} ({formatSignedPoints(o.points)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--site-text-secondary)] mb-1.5">Qualification Status</label>
              <select
                value={sbQual}
                onChange={(e) => setSbQual(e.target.value as QualificationStatus)}
                className="theme-control w-full h-10 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)]"
              >
                <option value="qualified">Qualified (0)</option>
                <option value="did_not_qualify">Didn't qualify (-5)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--site-text-secondary)] mb-1.5">Skipped Seasons (-20% each)</label>
              <input
                type="number"
                min={0}
                value={sbSkipped}
                onChange={(e) => setSbSkipped(Math.max(0, Number.parseInt(e.target.value, 10) || 0))}
                className="theme-control w-full h-10 px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: 'Grp Win', val: sbGrpWin, set: setSbGrpWin },
              { label: 'Knockout win', val: sbKoWin, set: setSbKoWin },
              { label: 'Grp lose', val: sbGrpLose, set: setSbGrpLose },
              { label: 'Knockout lose', val: sbKoLose, set: setSbKoLose },
              { label: 'Draw', val: sbDraw, set: setSbDraw },
              { label: '3 win in a row', val: sbStreakW, set: setSbStreakW },
              { label: '3 lose in a row', val: sbStreakL, set: setSbStreakL },
            ].map((f) => (
              <div key={f.label}>
                <label className="block text-[11px] font-semibold text-[var(--site-text-secondary)] mb-1 truncate">{f.label}</label>
                <input
                  type="number"
                  min={0}
                  value={f.val}
                  onChange={(e) => f.set(Math.max(0, Number.parseInt(e.target.value, 10) || 0))}
                  className="theme-control w-full h-9 px-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)]"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[var(--site-text-secondary)]">
            {sbStanding === 'champion' && (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sbUndefeated}
                  onChange={(e) => setSbUndefeated(e.target.checked)}
                  className="accent-[var(--site-accent)] w-4 h-4"
                />
                Undefeated (+10 pts)
              </label>
            )}
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sbNoWin}
                onChange={(e) => setSbNoWin(e.target.checked)}
                className="accent-rose-500 w-4 h-4"
              />
              No Win (eliminated) (-10 pts)
            </label>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[var(--site-border-subtle)] tabular-nums">
            <div>
              <div className="text-[11px] text-[var(--site-text-muted)]">Match</div>
              <div className="font-mono text-2xl font-bold text-[var(--site-text)] mt-0.5">{sandbox.totalMatches}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--site-text-muted)]">Point {sbSkipped > 0 ? `(after ${sbSkipped} skip)` : ''}</div>
              <div className="font-mono text-2xl font-bold text-[var(--site-text-secondary)] mt-0.5">
                {formatSignedPoints(sandbox.adjustedPoints)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--site-accent)]">Rating</div>
              <div className="font-mono text-2xl font-extrabold text-[var(--site-accent-bright)] mt-0.5">
                {formatRating(sandbox.rating)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

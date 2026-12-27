import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, SkipForward } from 'lucide-react';
import { getUnifiedSeasonsForFormat } from '../../engine/playerRankingEngine';
import { FCCDatabase, TournamentFormat } from '../../types/fcc';
import { PlayerParticipationStatus } from '../../types/players';

interface PlayerParticipationPanelProps {
  db: FCCDatabase;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  onOpenBattingEntry: () => void;
}

export function PlayerParticipationPanel({
  db,
  onUpdateDb,
  onSuccess,
  onError,
  onOpenBattingEntry,
}: PlayerParticipationPanelProps) {
  const [format, setFormat] = useState<TournamentFormat>('BIG');
  const seasons = useMemo(() => getUnifiedSeasonsForFormat(db, format), [db, format]);
  const [seasonNumber, setSeasonNumber] = useState<number>(
    seasons[seasons.length - 1]?.seasonNumber ?? 1
  );

  const players = db.players ?? [];
  const participations = db.playerParticipation ?? [];
  const battingEntries = db.battingEntries ?? [];
  const bowlingEntries = db.bowlingEntries ?? [];

  const getFirstSeasonInFormat = (playerId: string): number | null => {
    let min: number | null = null;
    for (const e of battingEntries) {
      if (e.playerId === playerId && e.format === format) {
        if (min === null || e.seasonNumber < min) min = e.seasonNumber;
      }
    }
    for (const e of bowlingEntries) {
      if (e.playerId === playerId && e.format === format) {
        if (min === null || e.seasonNumber < min) min = e.seasonNumber;
      }
    }
    return min;
  };

  const getHasStatsInSeason = (playerId: string, sNum: number): boolean => {
    return (
      battingEntries.some((e) => e.playerId === playerId && e.format === format && e.seasonNumber === sNum) ||
      bowlingEntries.some((e) => e.playerId === playerId && e.format === format && e.seasonNumber === sNum)
    );
  };

  const getStatusForSeason = (playerId: string, sNum: number): PlayerParticipationStatus | null => {
    const rec = participations.find(
      (p) => p.playerId === playerId && p.format === format && p.seasonNumber === sNum
    );
    return rec?.status ?? null;
  };

  const handleSetStatus = (playerId: string, nextStatus: PlayerParticipationStatus) => {
    const playerName = players.find((p) => p.id === playerId)?.name ?? 'Player';
    const firstSeason = getFirstSeasonInFormat(playerId);

    if (nextStatus === 'skipped') {
      if (firstSeason === null || seasonNumber <= firstSeason) {
        return onError(
          `Cannot apply Skipped deduction to ${playerName} for S-${seasonNumber} (${format}) because a player cannot be penalized before or on their first participating season.`
        );
      }
      if (getHasStatsInSeason(playerId, seasonNumber)) {
        return onError(
          `Cannot mark ${playerName} as Skipped for S-${seasonNumber} (${format}) because statistics already exist for this season.`
        );
      }
    }

    const existing = participations.find(
      (p) => p.playerId === playerId && p.format === format && p.seasonNumber === seasonNumber
    );
    if (existing && existing.status === nextStatus) {
      return onSuccess(`${playerName} is already marked "${nextStatus === 'played' ? 'Played' : 'Skipped'}" for S-${seasonNumber} (${format}). No duplicate deduction applied.`);
    }

    const filtered = participations.filter(
      (p) => !(p.playerId === playerId && p.format === format && p.seasonNumber === seasonNumber)
    );

    onUpdateDb({
      ...db,
      playerParticipation: [
        ...filtered,
        {
          playerId,
          seasonNumber,
          format,
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        },
      ],
    });

    if (nextStatus === 'skipped') {
      onSuccess(
        `Marked ${playerName} as Skipped for S-${seasonNumber} (${format}). One-time 20% effective points deduction applied automatically.`
      );
    } else {
      onSuccess(
        `Marked ${playerName} as Played This Season for S-${seasonNumber} (${format}). Enter their stats in Batting / Bowling Data Entry.`
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-[#F0D27A]">Player Season Participation</h3>
          <p className="text-xs text-zinc-400">
            For each previously registered player, choose <strong>Played This Season</strong> or <strong>Skipped This Season</strong> (-20% once per skipped season).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10.5px] font-semibold text-zinc-400 mb-1">Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as TournamentFormat)}
              className="h-9 px-3 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md"
            >
              <option value="BIG">Big Format</option>
              <option value="MINI">Mini Format</option>
            </select>
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold text-zinc-400 mb-1">Season</label>
            <input
              type="number"
              min={1}
              value={seasonNumber}
              onChange={(e) => setSeasonNumber(Math.max(1, Number(e.target.value) || 1))}
              className="h-9 w-24 px-3 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md"
            />
          </div>
        </div>
      </div>

      {players.length === 0 ? (
        <div className="border border-[#3D3214] rounded-lg bg-[#0E0E10] p-10 text-center space-y-3">
          <p className="text-sm text-zinc-300">No players registered yet.</p>
          <button
            type="button"
            onClick={onOpenBattingEntry}
            className="px-4 py-2 text-xs font-bold rounded bg-[#D4AF37] text-black cursor-pointer"
          >
            Register Players in Batting Data Entry
          </button>
        </div>
      ) : (
        <div className="border border-[#3D3214] rounded-lg bg-[#0E0E10] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left min-w-[600px]">
              <thead>
                <tr className="bg-[#15130E] text-[#D4AF37] uppercase text-[11px] border-b border-[#3D3214]">
                  <th className="py-2.5 px-4">Player</th>
                  <th className="py-2.5 px-3">First Season ({format})</th>
                  <th className="py-2.5 px-3">S-{seasonNumber} Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#251F11]">
                {players.map((player) => {
                  const firstSeason = getFirstSeasonInFormat(player.id);
                  const hasStats = getHasStatsInSeason(player.id, seasonNumber);
                  const explicitStatus = getStatusForSeason(player.id, seasonNumber);
                  const effectiveStatus = hasStats ? 'played' : explicitStatus;
                  const canSkip = firstSeason !== null && seasonNumber > firstSeason && !hasStats;

                  return (
                    <tr key={player.id} className="hover:bg-[#19160E]">
                      <td className="py-3 px-4 font-semibold text-white">{player.name}</td>
                      <td className="py-3 px-3 font-mono text-xs text-zinc-300">
                        {firstSeason !== null ? `S-${firstSeason}` : 'New Player'}
                      </td>
                      <td className="py-3 px-3">
                        {effectiveStatus === 'played' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[11px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            Played{hasStats ? ' (Stats Saved)' : ''}
                          </span>
                        ) : effectiveStatus === 'skipped' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/35 text-[11px] font-bold">
                            <SkipForward className="w-3 h-3" />
                            Skipped (-20%)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                            <AlertCircle className="w-3 h-3" />
                            Not Set
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSetStatus(player.id, 'played')}
                            className={`px-2.5 py-1.5 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                              effectiveStatus === 'played'
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-[#141418] text-zinc-200 border-[#4A3B17] hover:border-emerald-500'
                            }`}
                          >
                            Played This Season
                          </button>
                          <button
                            type="button"
                            disabled={!canSkip}
                            onClick={() => handleSetStatus(player.id, 'skipped')}
                            title={
                              !canSkip
                                ? hasStats
                                  ? 'Stats already saved for this season'
                                  : 'Cannot skip before or on first participating season'
                                : 'Apply one-time 20% effective points deduction'
                            }
                            className={`px-2.5 py-1.5 rounded text-[11px] font-bold border transition-colors ${
                              !canSkip
                                ? 'opacity-40 cursor-not-allowed bg-[#141418] text-zinc-500 border-zinc-800'
                                : effectiveStatus === 'skipped'
                                  ? 'bg-rose-700 text-white border-rose-500 cursor-pointer'
                                  : 'bg-[#141418] text-rose-200 border-[#5C1D28] hover:border-rose-500 cursor-pointer'
                            }`}
                          >
                            Skipped This Season
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

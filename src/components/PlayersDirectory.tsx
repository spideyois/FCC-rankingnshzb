import { useMemo, useState } from 'react';
import {
  Award,
  ChevronRight,
  FileText,
  Plus,
  Search,
  Trophy,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  computeHallOfFameLeaders,
  computePlayerAchievements,
  getAllPlayerRankingsSnapshot,
} from '../engine/playerAchievements';
import { getDocumentsForPlayer } from '../engine/pdfImportManager';
import { formatDecimal2 } from '../engine/playerRankingEngine';
import { generateId } from '../storage/fccStorage';
import { hexToRgba } from '../storage/themePrefs';
import { FCCDatabase, TournamentFormat } from '../types/fcc';
import { Player } from '../types/players';
import { PlayerProfileModal } from './PlayerProfileModal';

interface PlayersDirectoryProps {
  db: FCCDatabase;
  canEdit: boolean;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onRequestAdminUnlock: () => void;
}

type RosterFilter = 'all' | 'ranked' | 'with_docs';

export function PlayersDirectory({
  db,
  canEdit,
  onUpdateDb,
  onRequestAdminUnlock,
}: PlayersDirectoryProps) {
  const [search, setSearch] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('BIG');
  const [filter, setFilter] = useState<RosterFilter>('all');
  const [newPlayerName, setNewPlayerName] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<{
    player: Player;
    initialTab: 'batting' | 'bowling' | 'documents';
  } | null>(null);

  const snapshot = useMemo(() => getAllPlayerRankingsSnapshot(db), [db]);

  const hallOfFameLeaders = useMemo(
    () =>
      computeHallOfFameLeaders(
        snapshot.bigBat,
        snapshot.miniBat,
        snapshot.bigBowl,
        snapshot.miniBowl,
        db
      ),
    [snapshot, db]
  );

  const players = useMemo(() => db.players ?? [], [db.players]);

  const enrichedPlayers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return players
      .map((player) => {
        const bigBat = snapshot.bigBat.allRows.find((r) => r.player.id === player.id);
        const miniBat = snapshot.miniBat.allRows.find((r) => r.player.id === player.id);
        const bigBowl = snapshot.bigBowl.allRows.find((r) => r.player.id === player.id);
        const miniBowl = snapshot.miniBowl.allRows.find((r) => r.player.id === player.id);
        const activeBat = format === 'BIG' ? bigBat : miniBat;
        const activeBowl = format === 'BIG' ? bigBowl : miniBowl;
        const achievements = computePlayerAchievements(bigBat, miniBat, bigBowl, miniBowl);
        const docs = getDocumentsForPlayer(db, player.id);
        const teamName =
          activeBat?.latestTeamName ||
          activeBowl?.latestTeamName ||
          bigBat?.latestTeamName ||
          miniBat?.latestTeamName ||
          bigBowl?.latestTeamName ||
          miniBowl?.latestTeamName ||
          'Unassigned';
        const teamColor =
          activeBat?.latestTeamColor ||
          activeBowl?.latestTeamColor ||
          bigBat?.latestTeamColor ||
          miniBat?.latestTeamColor ||
          '#D4AF37';
        const isRanked = Boolean(
          bigBat?.isEligible || miniBat?.isEligible || bigBowl?.isEligible || miniBowl?.isEligible
        );
        return {
          player,
          activeBat,
          activeBowl,
          achievements,
          docsCount: docs.length,
          teamName,
          teamColor,
          isRanked,
          totalRuns: (bigBat?.totalRuns ?? 0) + (miniBat?.totalRuns ?? 0),
          totalWickets: (bigBowl?.totalWickets ?? 0) + (miniBowl?.totalWickets ?? 0),
        };
      })
      .filter((item) => {
        if (filter === 'ranked' && !item.isRanked) return false;
        if (filter === 'with_docs' && item.docsCount === 0) return false;
        if (!query) return true;
        return (
          item.player.name.toLowerCase().includes(query) ||
          item.player.id.toLowerCase().includes(query) ||
          item.teamName.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const ra = a.activeBat?.rank ?? 999;
        const rb = b.activeBat?.rank ?? 999;
        if (ra !== rb) return ra - rb;
        if (b.totalRuns !== a.totalRuns) return b.totalRuns - a.totalRuns;
        return a.player.name.localeCompare(b.player.name);
      });
  }, [players, snapshot, format, search, filter, db]);

  const handleAddPlayer = () => {
    const trimmed = newPlayerName.trim();
    if (!trimmed) {
      setAddError('Enter a player name.');
      return;
    }
    const exists = players.some(
      (p) => p.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setAddError(`Player "${trimmed}" is already registered.`);
      return;
    }
    const newPlayer: Player = {
      id: generateId('ply'),
      name: trimmed,
      createdAt: new Date().toISOString(),
    };
    onUpdateDb({
      ...db,
      players: [...players, newPlayer],
    });
    setNewPlayerName('');
    setAddError(null);
    setShowAddForm(false);
    setSelectedPlayer({ player: newPlayer, initialTab: 'documents' });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--site-border)] pb-5">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--site-text)]">
            Players
          </h2>
          <p className="text-sm text-[var(--site-text-muted)] mt-1">
            Individual FCC player profiles, career statistics, achievements, and dedicated PDF &amp; scorecard photo uploads.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setShowAddForm((v) => !v);
                setAddError(null);
              }}
              className="theme-btn theme-active-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Player
            </button>
          )}
        </div>
      </div>

      {/* Inline Add Player Form */}
      {showAddForm && canEdit && (
        <div className="theme-card p-4 flex flex-col sm:flex-row sm:items-end gap-3">
          <label className="flex-1 space-y-1">
            <span className="text-[11px] font-bold uppercase text-[var(--site-text-muted)]">
              New Player Name
            </span>
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => {
                setNewPlayerName(e.target.value);
                setAddError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddPlayer();
              }}
              placeholder="e.g. Shakib Hasan"
              className="w-full h-10 px-3 text-sm bg-[var(--site-bg)] text-[var(--site-text)] border border-[var(--site-border)] rounded-[4px] focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)]"
            />
          </label>
          <button
            type="button"
            onClick={handleAddPlayer}
            className="h-10 px-4 text-xs font-bold uppercase tracking-wider rounded-[4px] bg-emerald-500 text-black hover:bg-emerald-400 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Create &amp; Open Profile
          </button>
          {addError && <p className="text-xs text-rose-400 sm:self-center">{addError}</p>}
        </div>
      )}

      {/* Hall of Fame / Career Leaders Strip (strictly live data) */}
      {hallOfFameLeaders.length > 0 && (
        <section className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--site-accent-bright)]">
            <Trophy className="w-3.5 h-3.5" />
            Hall of Fame · Career Leaders
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {hallOfFameLeaders.map((leader) => {
              const p = players.find((x) => x.id === leader.playerId);
              return (
                <button
                  key={leader.label}
                  type="button"
                  onClick={() => p && setSelectedPlayer({ player: p, initialTab: 'batting' })}
                  className="theme-card p-3.5 text-left hover:border-[var(--site-accent)] transition-colors cursor-pointer"
                >
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--site-text-muted)]">
                    {leader.label}
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[var(--site-accent-bright)] mt-0.5 tabular-nums">
                    {leader.valueText}
                  </div>
                  <div className="text-xs font-bold text-[var(--site-text)] truncate mt-0.5">
                    {leader.playerName}
                  </div>
                  <div className="text-[10.5px] text-[var(--site-text-muted)]">{leader.subText}</div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-[var(--site-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search player name, ID, or team..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-[var(--site-surface-alt)] text-[var(--site-text)] border border-[var(--site-border)] rounded-[4px] focus:outline-none focus:ring-2 focus:ring-[var(--site-accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-[4px] bg-[var(--site-surface-alt)] border border-[var(--site-border)]">
            {(['BIG', 'MINI'] as TournamentFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-[3px] cursor-pointer ${
                  format === fmt
                    ? fmt === 'BIG'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#B91C3C] text-white'
                    : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-0.5 rounded-[4px] bg-[var(--site-surface-alt)] border border-[var(--site-border)]">
            {(
              [
                { id: 'all', label: `All (${players.length})` },
                { id: 'ranked', label: 'Ranked' },
                { id: 'with_docs', label: 'With Docs' },
              ] as { id: RosterFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-[3px] cursor-pointer whitespace-nowrap ${
                  filter === opt.id
                    ? 'bg-[var(--site-accent)] text-black'
                    : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Player Cards Grid */}
      {players.length === 0 ? (
        <div className="theme-card p-12 text-center space-y-3">
          <Users className="w-8 h-8 text-[var(--site-accent)] mx-auto" />
          <h3 className="text-base font-bold text-[var(--site-text)]">No Players Registered Yet</h3>
          <p className="text-xs sm:text-sm text-[var(--site-text-muted)] max-w-md mx-auto">
            Add players here or import them via Admin Panel → PDF Statistics Upload. Every player gets their own dedicated PDF &amp; scorecard photo upload area.
          </p>
        </div>
      ) : enrichedPlayers.length === 0 ? (
        <div className="theme-card p-10 text-center text-sm text-[var(--site-text-muted)]">
          No players match your search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {enrichedPlayers.map((item) => {
            const accentHex = item.teamColor || '#D4AF37';
            return (
              <div
                key={item.player.id}
                className="theme-card overflow-hidden flex flex-col justify-between transition-all hover:brightness-105"
                style={{ borderColor: hexToRgba(accentHex, 0.5) }}
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: accentHex }} />

                <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        {item.activeBat?.rank && (
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--site-surface-alt)] border border-[var(--site-border-subtle)] text-[var(--site-accent-bright)]">
                            #{item.activeBat.rank} {format}
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-[var(--site-text-muted)]">
                          {item.player.id}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[var(--site-text)] truncate">
                        {item.player.name}
                      </h3>
                      <p className="text-xs text-[var(--site-text-muted)] truncate">{item.teamName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPlayer({ player: item.player, initialTab: 'documents' })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-bold rounded-[4px] border border-[var(--site-border)] bg-[var(--site-surface-alt)] text-[var(--site-accent-bright)] hover:border-[var(--site-accent)] cursor-pointer shrink-0"
                      title="Open player document upload"
                    >
                      <Upload className="w-3 h-3" />
                      Docs ({item.docsCount})
                    </button>
                  </div>

                  {/* Quick Stats */}
                  <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[var(--site-border-subtle)] tabular-nums text-center">
                    <div>
                      <div className="text-[10px] uppercase text-[var(--site-text-muted)]">Runs</div>
                      <div className="font-mono text-sm font-bold text-[var(--site-text)]">{item.totalRuns}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[var(--site-text-muted)]">Bat Rtg</div>
                      <div className="font-mono text-sm font-extrabold text-[var(--site-accent-bright)]">
                        {item.activeBat ? formatDecimal2(item.activeBat.rating) : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[var(--site-text-muted)]">Wkts</div>
                      <div className="font-mono text-sm font-bold text-[var(--site-text)]">{item.totalWickets}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[var(--site-text-muted)]">Badges</div>
                      <div className="font-mono text-sm font-bold text-emerald-400">{item.achievements.length}</div>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--site-border-subtle)] text-[11px]">
                    <div className="flex items-center gap-2 text-[var(--site-text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        {item.docsCount} doc{item.docsCount === 1 ? '' : 's'}
                      </span>
                      {item.achievements.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Award className="w-3 h-3" />
                          {item.achievements[0].label}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPlayer({ player: item.player, initialTab: 'batting' })
                      }
                      className="inline-flex items-center gap-0.5 font-bold text-[var(--site-accent-bright)] hover:underline cursor-pointer shrink-0"
                    >
                      Open Profile
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedPlayer && (
        <PlayerProfileModal
          mode="player"
          player={selectedPlayer.player}
          initialFormat={format}
          initialTab={selectedPlayer.initialTab}
          db={db}
          canEdit={canEdit}
          onUpdateDb={onUpdateDb}
          onRequestAdminUnlock={onRequestAdminUnlock}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
    </div>
  );
}

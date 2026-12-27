import { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2, UserPlus } from 'lucide-react';
import {
  calculateBattingEntryBreakdown,
  calculateStrikeRate,
  formatDecimal2,
  formatPointsDisplay,
  formatSignedDecimal,
  getEffectiveBattingRules,
  getUnifiedSeasonsForFormat,
} from '../../engine/playerRankingEngine';
import { generateId } from '../../storage/fccStorage';
import { FCCDatabase, TournamentFormat } from '../../types/fcc';
import { BattingSeasonEntry, Player } from '../../types/players';

interface PlayerBattingEntryPanelProps {
  db: FCCDatabase;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const INPUT_CLASS =
  'w-full h-9 px-2.5 text-xs sm:text-sm bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]';

const LABEL_CLASS = 'block text-[11px] font-semibold text-zinc-300 mb-1';

export function PlayerBattingEntryPanel({
  db,
  onUpdateDb,
  onSuccess,
  onError,
}: PlayerBattingEntryPanelProps) {
  const players = db.players ?? [];
  const entries = db.battingEntries ?? [];
  const rules = getEffectiveBattingRules(db);

  const [newPlayerName, setNewPlayerName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [filterFormat, setFilterFormat] = useState<'ALL' | TournamentFormat>('ALL');
  const [filterSeason, setFilterSeason] = useState<string>('ALL');

  // Exact 18 fields (SR is auto-calculated, never manually typed)
  const [playerId, setPlayerId] = useState<string>(players[0]?.id ?? '');
  const [seasonNumber, setSeasonNumber] = useState<number>(1);
  const [format, setFormat] = useState<TournamentFormat>('BIG');
  const [teamId, setTeamId] = useState<string>(db.teams[0]?.id ?? '');
  const [innings, setInnings] = useState<number>(0);
  const [runs, setRuns] = useState<number>(0);
  const [count30, setCount30] = useState<number>(0);
  const [count50, setCount50] = useState<number>(0);
  const [count70, setCount70] = useState<number>(0);
  const [count100, setCount100] = useState<number>(0);
  const [final30, setFinal30] = useState<number>(0);
  const [final50, setFinal50] = useState<number>(0);
  const [final70, setFinal70] = useState<number>(0);
  const [final100, setFinal100] = useState<number>(0);
  const [ducks, setDucks] = useState<number>(0);
  const [notOuts, setNotOuts] = useState<number>(0);
  const [ballsFaced, setBallsFaced] = useState<number>(0);

  const seasonsForFormat = useMemo(
    () => getUnifiedSeasonsForFormat(db, format),
    [db, format]
  );

  const allSeasonNumbers = useMemo(() => {
    const s = new Set<number>();
    for (const e of entries) s.add(e.seasonNumber);
    for (const t of db.tournaments) s.add(t.seasonNumber);
    return Array.from(s).sort((a, b) => a - b);
  }, [entries, db.tournaments]);

  const livePreview = useMemo(() => {
    const temp: BattingSeasonEntry = {
      id: 'preview',
      playerId,
      seasonNumber,
      format,
      teamId,
      innings: Math.max(0, innings),
      runs: Math.max(0, runs),
      count30: Math.max(0, count30),
      count50: Math.max(0, count50),
      count70: Math.max(0, count70),
      count100: Math.max(0, count100),
      final30: Math.max(0, final30),
      final50: Math.max(0, final50),
      final70: Math.max(0, final70),
      final100: Math.max(0, final100),
      ducks: Math.max(0, ducks),
      notOuts: Math.max(0, notOuts),
      ballsFaced: Math.max(0, ballsFaced),
      updatedAt: '',
    };
    return calculateBattingEntryBreakdown(
      temp,
      rules,
      db.teams.find((t) => t.id === teamId)?.name ?? ''
    );
  }, [
    playerId,
    seasonNumber,
    format,
    teamId,
    innings,
    runs,
    count30,
    count50,
    count70,
    count100,
    final30,
    final50,
    final70,
    final100,
    ducks,
    notOuts,
    ballsFaced,
    rules,
    db.teams,
  ]);

  const resetForm = () => {
    setEditingId(null);
    setInnings(0);
    setRuns(0);
    setCount30(0);
    setCount50(0);
    setCount70(0);
    setCount100(0);
    setFinal30(0);
    setFinal50(0);
    setFinal70(0);
    setFinal100(0);
    setDucks(0);
    setNotOuts(0);
    setBallsFaced(0);
  };

  const handleAddPlayer = () => {
    const trimmed = newPlayerName.trim();
    if (!trimmed) return onError('Enter a player name first.');
    if (players.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      return onError(`Player "${trimmed}" already exists.`);
    }
    const created: Player = {
      id: generateId('player'),
      name: trimmed,
      createdAt: new Date().toISOString(),
    };
    onUpdateDb({ ...db, players: [...players, created] });
    setPlayerId(created.id);
    setNewPlayerName('');
    onSuccess(`Registered player "${trimmed}".`);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerId) return onError('Select or add a Player Name.');
    if (!teamId) return onError('Select the team this player played for.');
    if (!Number.isInteger(seasonNumber) || seasonNumber < 1) {
      return onError('Season number must be a positive integer (1, 2, 3...).');
    }
    if (innings < 0 || runs < 0 || ballsFaced < 0) {
      return onError('Innings, Runs, and Balls Faced cannot be negative.');
    }

    // Prevent duplicate player-season-format records unless editing existing record
    const duplicate = entries.find(
      (en) =>
        en.id !== editingId &&
        en.playerId === playerId &&
        en.seasonNumber === seasonNumber &&
        en.format === format
    );
    if (duplicate) {
      const pName = players.find((p) => p.id === playerId)?.name ?? 'This player';
      return onError(
        `Duplicate entry blocked: ${pName} already has a Season ${seasonNumber} (${format}) batting record. Click Edit on the existing record to update it.`
      );
    }

    const now = new Date().toISOString();
    const record: BattingSeasonEntry = {
      id: editingId ?? generateId('bat'),
      playerId,
      seasonNumber,
      format,
      teamId,
      innings: Math.floor(Math.max(0, innings)),
      runs: Math.floor(Math.max(0, runs)),
      count30: Math.floor(Math.max(0, count30)),
      count50: Math.floor(Math.max(0, count50)),
      count70: Math.floor(Math.max(0, count70)),
      count100: Math.floor(Math.max(0, count100)),
      final30: Math.floor(Math.max(0, final30)),
      final50: Math.floor(Math.max(0, final50)),
      final70: Math.floor(Math.max(0, final70)),
      final100: Math.floor(Math.max(0, final100)),
      ducks: Math.floor(Math.max(0, ducks)),
      notOuts: Math.floor(Math.max(0, notOuts)),
      ballsFaced: Math.floor(Math.max(0, ballsFaced)),
      updatedAt: now,
    };

    const nextEntries = editingId
      ? entries.map((en) => (en.id === editingId ? record : en))
      : [...entries, record];

    // Automatically record participation as 'played' for this player-season-format (prevents accidental skip decay!)
    const prevParts = (db.playerParticipation ?? []).filter(
      (p) => !(p.playerId === playerId && p.seasonNumber === seasonNumber && p.format === format)
    );

    onUpdateDb({
      ...db,
      battingEntries: nextEntries,
      playerParticipation: [
        ...prevParts,
        { playerId, seasonNumber, format, status: 'played', updatedAt: now },
      ],
    });

    const pName = players.find((p) => p.id === playerId)?.name ?? 'Player';
    onSuccess(
      `${editingId ? 'Updated' : 'Saved'} ${pName} — S-${seasonNumber} (${format}) batting entry. Rankings recalculated automatically.`
    );
    resetForm();
  };

  const handleEdit = (en: BattingSeasonEntry) => {
    setEditingId(en.id);
    setPlayerId(en.playerId);
    setSeasonNumber(en.seasonNumber);
    setFormat(en.format);
    setTeamId(en.teamId);
    setInnings(en.innings);
    setRuns(en.runs);
    setCount30(en.count30);
    setCount50(en.count50);
    setCount70(en.count70);
    setCount100(en.count100);
    setFinal30(en.final30);
    setFinal50(en.final50);
    setFinal70(en.final70);
    setFinal100(en.final100);
    setDucks(en.ducks);
    setNotOuts(en.notOuts);
    setBallsFaced(en.ballsFaced);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (en: BattingSeasonEntry) => {
    onUpdateDb({
      ...db,
      battingEntries: entries.filter((x) => x.id !== en.id),
    });
    setConfirmDeleteId(null);
    if (editingId === en.id) resetForm();
    onSuccess('Deleted batting entry. Career ratings recalculated automatically.');
  };

  const filteredEntries = useMemo(() => {
    return [...entries]
      .filter((e) => filterFormat === 'ALL' || e.format === filterFormat)
      .filter((e) => filterSeason === 'ALL' || e.seasonNumber === Number(filterSeason))
      .sort((a, b) => {
        if (b.seasonNumber !== a.seasonNumber) return b.seasonNumber - a.seasonNumber;
        return a.format.localeCompare(b.format);
      });
  }, [entries, filterFormat, filterSeason]);

  const toNum = (v: string) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  };

  const playerMap = new Map(players.map((p) => [p.id, p.name]));
  const teamMap = new Map(db.teams.map((t) => [t.id, t.name]));

  return (
    <div className="space-y-6">
      {/* Quick Add Player Bar */}
      <div className="border border-[#3D3214] rounded-lg bg-[#111113] p-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className={LABEL_CLASS}>Quick Register New Player</label>
          <input
            type="text"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
            placeholder="e.g. Arif Hasan"
            className={INPUT_CLASS}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddPlayer();
              }
            }}
          />
        </div>
        <button
          type="button"
          onClick={handleAddPlayer}
          className="h-9 px-4 text-xs font-bold bg-[#1F190B] border border-[#D4AF37]/60 text-[#F5D76E] rounded-md hover:bg-[#2A220F] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Add Player
        </button>
      </div>

      {/* Batting Entry Form (18 fields, SR auto-calculated) */}
      <form
        onSubmit={handleSave}
        className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 space-y-5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-base font-bold text-[#F0D27A] flex items-center gap-2">
            {editingId ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'Edit Batting Season Record' : 'Add Batting Season Record'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs underline text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancel Editing
            </button>
          )}
        </div>

        {/* Row 1: Identity & Context (Fields 1–4) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className={LABEL_CLASS}>1. Player Name</label>
            <select
              value={playerId}
              onChange={(e) => setPlayerId(e.target.value)}
              className={INPUT_CLASS}
              required
            >
              <option value="">Select player...</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={LABEL_CLASS}>2. Season</label>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                value={seasonNumber}
                onChange={(e) => setSeasonNumber(Math.max(1, toNum(e.target.value)))}
                className={INPUT_CLASS}
                required
              />
              {seasonsForFormat.length > 0 && (
                <select
                  aria-label="Pick existing season"
                  value={seasonNumber}
                  onChange={(e) => setSeasonNumber(Number(e.target.value))}
                  className={`${INPUT_CLASS} max-w-[96px]`}
                >
                  {seasonsForFormat.map((s) => (
                    <option key={s.seasonNumber} value={s.seasonNumber}>
                      S-{s.seasonNumber}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>3. Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as TournamentFormat)}
              className={INPUT_CLASS}
            >
              <option value="BIG">Big Format</option>
              <option value="MINI">Mini Format</option>
            </select>
          </div>

          <div>
            <label className={LABEL_CLASS}>4. Played For (Team)</label>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className={INPUT_CLASS}
              required
            >
              <option value="">Select team...</option>
              {db.teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Core Stats (Fields 5, 6, 15, 16, 17, 18) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <div>
            <label className={LABEL_CLASS}>5. Innings</label>
            <input type="number" min={0} value={innings} onChange={(e) => setInnings(toNum(e.target.value))} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>6. Runs</label>
            <input type="number" min={0} value={runs} onChange={(e) => setRuns(toNum(e.target.value))} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>15. Ducks</label>
            <input type="number" min={0} value={ducks} onChange={(e) => setDucks(toNum(e.target.value))} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>16. Not Outs</label>
            <input type="number" min={0} value={notOuts} onChange={(e) => setNotOuts(toNum(e.target.value))} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>17. Balls Faced</label>
            <input type="number" min={0} value={ballsFaced} onChange={(e) => setBallsFaced(toNum(e.target.value))} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>18. Strike Rate (Auto)</label>
            <div className="h-9 px-2.5 flex items-center rounded-md bg-[#1B160D] border border-[#D4AF37]/40 font-mono text-xs sm:text-sm font-bold text-[#F5D76E]">
              {formatDecimal2(calculateStrikeRate(runs, ballsFaced))}
            </div>
          </div>
        </div>

        {/* Row 3: Regular Milestones (7–10) & Final Milestones (11–14) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-md border border-[#3D3214] bg-[#0D0D0F] space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
              Regular Milestones (Separate)
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              <div>
                <label className={LABEL_CLASS}>7. 30+</label>
                <input type="number" min={0} value={count30} onChange={(e) => setCount30(toNum(e.target.value))} className={INPUT_CLASS} />
              </div>
              <div>
                <label className={LABEL_CLASS}>8. 50+</label>
                <input type="number" min={0} value={count50} onChange={(e) => setCount50(toNum(e.target.value))} className={INPUT_CLASS} />
              </div>
              <div>
                <label className={LABEL_CLASS}>9. 70+</label>
                <input type="number" min={0} value={count70} onChange={(e) => setCount70(toNum(e.target.value))} className={INPUT_CLASS} />
              </div>
              <div>
                <label className={LABEL_CLASS}>10. 100+</label>
                <input type="number" min={0} value={count100} onChange={(e) => setCount100(toNum(e.target.value))} className={INPUT_CLASS} />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-md border border-[#5C4A1E] bg-[#141008] space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#F5D76E]">
              Final Milestones (Separate Bonus)
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              <div>
                <label className={LABEL_CLASS}>11. 30+ (F)</label>
                <input type="number" min={0} value={final30} onChange={(e) => setFinal30(toNum(e.target.value))} className={INPUT_CLASS} />
              </div>
              <div>
                <label className={LABEL_CLASS}>12. 50+ (F)</label>
                <input type="number" min={0} value={final50} onChange={(e) => setFinal50(toNum(e.target.value))} className={INPUT_CLASS} />
              </div>
              <div>
                <label className={LABEL_CLASS}>13. 70+ (F)</label>
                <input type="number" min={0} value={final70} onChange={(e) => setFinal70(toNum(e.target.value))} className={INPUT_CLASS} />
              </div>
              <div>
                <label className={LABEL_CLASS}>14. 100+ (F)</label>
                <input type="number" min={0} value={final100} onChange={(e) => setFinal100(toNum(e.target.value))} className={INPUT_CLASS} />
              </div>
            </div>
          </div>
        </div>

        {/* Live Automatic Points Calculation Preview (Read-Only) */}
        <div className="p-3.5 rounded-md border border-[#3D3214] bg-[#0B0B0D] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-zinc-300 tabular-nums">
            <span>Runs: <strong className="text-white">{formatSignedDecimal(livePreview.runPoints)}</strong></span>
            <span>Reg MS: <strong className="text-white">{formatSignedDecimal(livePreview.regular30Points + livePreview.regular50Points + livePreview.regular70Points + livePreview.regular100Points)}</strong></span>
            <span>Final MS: <strong className="text-[#F5D76E]">{formatSignedDecimal(livePreview.final30Points + livePreview.final50Points + livePreview.final70Points + livePreview.final100Points)}</strong></span>
            <span>Ducks: <strong className="text-rose-400">{formatSignedDecimal(livePreview.duckPenaltyPoints)}</strong></span>
            <span>Not Outs: <strong className="text-emerald-400">{formatSignedDecimal(livePreview.notOutBonusPoints)}</strong></span>
            <span>SR Bonus: <strong className="text-white">{formatSignedDecimal(livePreview.strikeRatePoints)}</strong></span>
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <span className="text-zinc-400">
              Total: <strong className="text-white text-sm">{formatPointsDisplay(livePreview.totalPoints)}</strong>
            </span>
            <span className="text-[#F5D76E]">
              Rating: <strong className="text-sm">{formatDecimal2(livePreview.rating)}</strong>
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2.5">
          <button
            type="submit"
            className="px-5 py-2 text-xs sm:text-sm font-bold rounded-md bg-[#D4AF37] text-black hover:bg-[#F5D76E] transition-colors cursor-pointer"
          >
            {editingId ? 'Save Updated Record' : 'Save Batting Entry'}
          </button>
        </div>
      </form>

      {/* Recorded Batting Entries Table */}
      <div className="border border-[#3D3214] rounded-lg bg-[#0E0E10] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#3D3214] flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-white">
            Saved Batting Records ({filteredEntries.length})
          </h4>
          <div className="flex items-center gap-2">
            <select
              value={filterFormat}
              onChange={(e) => setFilterFormat(e.target.value as 'ALL' | TournamentFormat)}
              className="h-8 px-2 text-xs bg-[#141418] text-white border border-[#4A3B17] rounded"
            >
              <option value="ALL">All Formats</option>
              <option value="BIG">BIG</option>
              <option value="MINI">MINI</option>
            </select>
            <select
              value={filterSeason}
              onChange={(e) => setFilterSeason(e.target.value)}
              className="h-8 px-2 text-xs bg-[#141418] text-white border border-[#4A3B17] rounded"
            >
              <option value="ALL">All Seasons</option>
              {allSeasonNumbers.map((s) => (
                <option key={s} value={String(s)}>S-{s}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-400">
            No batting records saved yet. Use the form above to add season-wise player statistics.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[760px] tabular-nums">
              <thead>
                <tr className="bg-[#15130E] text-[#D4AF37] uppercase border-b border-[#3D3214]">
                  <th className="py-2.5 px-3">Season</th>
                  <th className="py-2.5 px-2">Fmt</th>
                  <th className="py-2.5 px-3">Player</th>
                  <th className="py-2.5 px-3">Team</th>
                  <th className="py-2.5 px-2 text-center">Inn</th>
                  <th className="py-2.5 px-2 text-center">Runs</th>
                  <th className="py-2.5 px-2 text-center">Balls</th>
                  <th className="py-2.5 px-2 text-center">SR</th>
                  <th className="py-2.5 px-2 text-right">Pts</th>
                  <th className="py-2.5 px-2 text-right">Rating</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#251F11]">
                {filteredEntries.map((en) => {
                  const bd = calculateBattingEntryBreakdown(
                    en,
                    rules,
                    teamMap.get(en.teamId) ?? 'Unknown'
                  );
                  return (
                    <tr key={en.id} className="hover:bg-[#19160E]">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#F5D76E]">S-{en.seasonNumber}</td>
                      <td className="py-2.5 px-2">
                        <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${en.format === 'BIG' ? 'bg-blue-600 text-white' : 'bg-rose-800 text-white'}`}>
                          {en.format}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-white">{playerMap.get(en.playerId) ?? 'Unknown'}</td>
                      <td className="py-2.5 px-3 text-zinc-300">{teamMap.get(en.teamId) ?? 'Unknown'}</td>
                      <td className="py-2.5 px-2 text-center">{en.innings}</td>
                      <td className="py-2.5 px-2 text-center font-semibold text-white">{en.runs}</td>
                      <td className="py-2.5 px-2 text-center">{en.ballsFaced}</td>
                      <td className="py-2.5 px-2 text-center font-mono">{formatDecimal2(bd.strikeRate)}</td>
                      <td className="py-2.5 px-2 text-right font-mono text-white">{formatPointsDisplay(bd.totalPoints)}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-[#F5D76E]">{formatDecimal2(bd.rating)}</td>
                      <td className="py-2.5 px-3 text-right">
                        {confirmDeleteId === en.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDelete(en)}
                              className="px-2 py-1 text-[10px] font-bold bg-rose-600 text-white rounded cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-1 text-[10px] text-zinc-400 hover:text-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(en)}
                              className="p-1 text-zinc-400 hover:text-[#F5D76E] cursor-pointer"
                              aria-label="Edit entry"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(en.id)}
                              className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer"
                              aria-label="Delete entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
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

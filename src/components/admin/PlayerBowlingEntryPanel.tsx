import { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2, UserPlus } from 'lucide-react';
import {
  calculateBowlingEntryPoints,
  calculateEconomyRate,
  formatDecimal2,
  formatPointsDisplay,
  getEffectiveBowlingRules,
  oversToBalls,
} from '../../engine/playerRankingEngine';
import { generateId } from '../../storage/fccStorage';
import { FCCDatabase, TournamentFormat } from '../../types/fcc';
import { BowlingSeasonEntry, Player } from '../../types/players';

interface PlayerBowlingEntryPanelProps {
  db: FCCDatabase;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const INPUT_CLASS =
  'w-full h-9 px-2.5 text-xs sm:text-sm bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]';

const LABEL_CLASS = 'block text-[11px] font-semibold text-zinc-300 mb-1';

export function PlayerBowlingEntryPanel({
  db,
  onUpdateDb,
  onSuccess,
  onError,
}: PlayerBowlingEntryPanelProps) {
  const players = db.players ?? [];
  const entries = db.bowlingEntries ?? [];
  const rules = getEffectiveBowlingRules(db);

  const [newPlayerName, setNewPlayerName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [playerId, setPlayerId] = useState<string>(players[0]?.id ?? '');
  const [seasonNumber, setSeasonNumber] = useState<number>(1);
  const [format, setFormat] = useState<TournamentFormat>('BIG');
  const [teamId, setTeamId] = useState<string>(db.teams[0]?.id ?? '');
  const [matches, setMatches] = useState<number>(0);
  const [innings, setInnings] = useState<number>(0);
  const [overs, setOvers] = useState<string>('0.0');
  const [runsConceded, setRunsConceded] = useState<number>(0);
  const [wickets, setWickets] = useState<number>(0);
  const [maidens, setMaidens] = useState<number>(0);
  const [count3W, setCount3W] = useState<number>(0);
  const [count4W, setCount4W] = useState<number>(0);
  const [count5W, setCount5W] = useState<number>(0);
  const [final3W, setFinal3W] = useState<number>(0);
  const [final4W, setFinal4W] = useState<number>(0);
  const [final5W, setFinal5W] = useState<number>(0);
  const [hatTricks, setHatTricks] = useState<number>(0);

  const parsedOvers = Number.parseFloat(overs) || 0;
  const computedBalls = oversToBalls(parsedOvers);
  const liveEcon = calculateEconomyRate(runsConceded, computedBalls);
  const previewPoints = useMemo(() => {
    const temp: BowlingSeasonEntry = {
      id: 'preview',
      playerId,
      seasonNumber,
      format,
      teamId,
      matches,
      innings,
      overs: parsedOvers,
      ballsBowled: computedBalls,
      runsConceded,
      wickets,
      maidens,
      dotBalls: 0,
      wides: 0,
      noBalls: 0,
      count3W,
      count4W,
      count5W,
      final3W,
      final4W,
      final5W,
      hatTricks,
      finalWickets: 0,
      updatedAt: '',
    };
    return calculateBowlingEntryPoints(temp, rules);
  }, [
    playerId,
    seasonNumber,
    format,
    teamId,
    matches,
    innings,
    parsedOvers,
    computedBalls,
    runsConceded,
    wickets,
    maidens,
    count3W,
    count4W,
    count5W,
    final3W,
    final4W,
    final5W,
    hatTricks,
    rules,
  ]);

  const toNum = (v: string) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  };

  const resetForm = () => {
    setEditingId(null);
    setMatches(0);
    setInnings(0);
    setOvers('0.0');
    setRunsConceded(0);
    setWickets(0);
    setMaidens(0);
    setCount3W(0);
    setCount4W(0);
    setCount5W(0);
    setFinal3W(0);
    setFinal4W(0);
    setFinal5W(0);
    setHatTricks(0);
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
    if (!teamId) return onError('Select the team this bowler played for.');

    const duplicate = entries.find(
      (en) =>
        en.id !== editingId &&
        en.playerId === playerId &&
        en.seasonNumber === seasonNumber &&
        en.format === format
    );
    if (duplicate) {
      const pName = players.find((p) => p.id === playerId)?.name ?? 'This bowler';
      return onError(
        `Duplicate entry blocked: ${pName} already has a Season ${seasonNumber} (${format}) bowling record.`
      );
    }

    const now = new Date().toISOString();
    const existing = editingId ? entries.find((en) => en.id === editingId) : undefined;
    const record: BowlingSeasonEntry = {
      id: editingId ?? generateId('bowl'),
      playerId,
      seasonNumber,
      format,
      teamId,
      matches,
      innings,
      overs: parsedOvers,
      ballsBowled: computedBalls,
      runsConceded,
      wickets,
      maidens,
      dotBalls: existing?.dotBalls ?? 0,
      wides: existing?.wides ?? 0,
      noBalls: existing?.noBalls ?? 0,
      count3W,
      count4W,
      count5W,
      final3W,
      final4W,
      final5W,
      hatTricks,
      finalWickets: existing?.finalWickets ?? 0,
      updatedAt: now,
    };

    const nextEntries = editingId
      ? entries.map((en) => (en.id === editingId ? record : en))
      : [...entries, record];

    const prevParts = (db.playerParticipation ?? []).filter(
      (p) => !(p.playerId === playerId && p.seasonNumber === seasonNumber && p.format === format)
    );

    onUpdateDb({
      ...db,
      bowlingEntries: nextEntries,
      playerParticipation: [
        ...prevParts,
        { playerId, seasonNumber, format, status: 'played', updatedAt: now },
      ],
    });
    onSuccess(`${editingId ? 'Updated' : 'Saved'} bowling season record.`);
    resetForm();
  };

  const handleEdit = (en: BowlingSeasonEntry) => {
    setEditingId(en.id);
    setPlayerId(en.playerId);
    setSeasonNumber(en.seasonNumber);
    setFormat(en.format);
    setTeamId(en.teamId);
    setMatches(en.matches);
    setInnings(en.innings);
    setOvers(String(en.overs));
    setRunsConceded(en.runsConceded);
    setWickets(en.wickets);
    setMaidens(en.maidens);
    setCount3W(en.count3W);
    setCount4W(en.count4W);
    setCount5W(en.count5W);
    setFinal3W(en.final3W ?? 0);
    setFinal4W(en.final4W ?? 0);
    setFinal5W(en.final5W ?? 0);
    setHatTricks(en.hatTricks ?? 0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (en: BowlingSeasonEntry) => {
    onUpdateDb({
      ...db,
      bowlingEntries: entries.filter((x) => x.id !== en.id),
    });
    setConfirmDeleteId(null);
    if (editingId === en.id) resetForm();
    onSuccess('Deleted bowling entry.');
  };

  const playerMap = new Map(players.map((p) => [p.id, p.name]));
  const teamMap = new Map(db.teams.map((t) => [t.id, t.name]));

  return (
    <div className="space-y-6">
      {!rules.configured && (
        <div className="p-3.5 rounded-md border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200">
          Note: Official FCC Bowling scoring rules are not yet configured. You can save raw bowling statistics now — points and ratings will activate immediately once you configure Bowling Rules in the <strong>Ranking Rules</strong> tab.
        </div>
      )}

      <div className="border border-[#3D3214] rounded-lg bg-[#111113] p-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className={LABEL_CLASS}>Quick Register New Player</label>
          <input
            type="text"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
            placeholder="e.g. Tanvir Ahmed"
            className={INPUT_CLASS}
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

      <form onSubmit={handleSave} className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#F0D27A] flex items-center gap-2">
            {editingId ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'Edit Bowling Season Record' : 'Add Bowling Season Record'}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs underline text-zinc-400 hover:text-white cursor-pointer">
              Cancel Editing
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className={LABEL_CLASS}>Player Name</label>
            <select value={playerId} onChange={(e) => setPlayerId(e.target.value)} className={INPUT_CLASS} required>
              <option value="">Select player...</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Season</label>
            <input type="number" min={1} value={seasonNumber} onChange={(e) => setSeasonNumber(Math.max(1, toNum(e.target.value)))} className={INPUT_CLASS} required />
          </div>
          <div>
            <label className={LABEL_CLASS}>Format</label>
            <select value={format} onChange={(e) => setFormat(e.target.value as TournamentFormat)} className={INPUT_CLASS}>
              <option value="BIG">Big Format</option>
              <option value="MINI">Mini Format</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Played For (Team)</label>
            <select value={teamId} onChange={(e) => setTeamId(e.target.value)} className={INPUT_CLASS} required>
              <option value="">Select team...</option>
              {db.teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3.5">
          <div><label className={LABEL_CLASS}>Matches</label><input type="number" min={0} value={matches} onChange={(e) => setMatches(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Innings</label><input type="number" min={0} value={innings} onChange={(e) => setInnings(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Overs (e.g. 12.4)</label><input type="text" value={overs} onChange={(e) => setOvers(e.target.value)} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Runs Conceded</label><input type="number" min={0} value={runsConceded} onChange={(e) => setRunsConceded(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Wickets</label><input type="number" min={0} value={wickets} onChange={(e) => setWickets(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Economy (Auto)</label><div className="h-9 px-2.5 flex items-center rounded-md bg-[#1B160D] border border-[#D4AF37]/40 font-mono text-sm font-bold text-[#F5D76E]">{formatDecimal2(liveEcon)}</div></div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
          <div><label className={LABEL_CLASS}>Maidens (+3)</label><input type="number" min={0} value={maidens} onChange={(e) => setMaidens(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Hat-tricks (+10)</label><input type="number" min={0} value={hatTricks} onChange={(e) => setHatTricks(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Normal 3W (+5)</label><input type="number" min={0} value={count3W} onChange={(e) => setCount3W(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Normal 4W (+10)</label><input type="number" min={0} value={count4W} onChange={(e) => setCount4W(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Normal 5W (+20)</label><input type="number" min={0} value={count5W} onChange={(e) => setCount5W(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Final 3W (+10)</label><input type="number" min={0} value={final3W} onChange={(e) => setFinal3W(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Final 4W (+15)</label><input type="number" min={0} value={final4W} onChange={(e) => setFinal4W(toNum(e.target.value))} className={INPUT_CLASS} /></div>
          <div><label className={LABEL_CLASS}>Final 5W (+25)</label><input type="number" min={0} value={final5W} onChange={(e) => setFinal5W(toNum(e.target.value))} className={INPUT_CLASS} /></div>
        </div>

        <p className="text-[11px] text-zinc-400">
          Note: Enter Final-match 3W/4W/5W hauls only in the <strong className="text-[#F5D76E]">Final</strong> fields (they replace normal milestone points rather than stacking on top). Economy points require ≥ 3.0 career overs (18 balls).
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-zinc-400">
            Calculated Points:{' '}
            <strong className="font-mono text-[#F5D76E]">
              {previewPoints !== null ? formatPointsDisplay(previewPoints) : 'Pending bowling rules'}
            </strong>
          </div>
          <button
            type="submit"
            className="px-5 py-2 text-xs sm:text-sm font-bold rounded-md bg-[#D4AF37] text-black hover:bg-[#F5D76E] transition-colors cursor-pointer"
          >
            {editingId ? 'Save Updated Record' : 'Save Bowling Entry'}
          </button>
        </div>
      </form>

      <div className="border border-[#3D3214] rounded-lg bg-[#0E0E10] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#3D3214]">
          <h4 className="text-sm font-bold text-white">Saved Bowling Records ({entries.length})</h4>
        </div>
        {entries.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-400">No bowling records saved yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[680px] tabular-nums">
              <thead>
                <tr className="bg-[#15130E] text-[#D4AF37] uppercase border-b border-[#3D3214]">
                  <th className="py-2.5 px-3">Season</th>
                  <th className="py-2.5 px-2">Fmt</th>
                  <th className="py-2.5 px-3">Player</th>
                  <th className="py-2.5 px-3">Team</th>
                  <th className="py-2.5 px-2 text-center">Inn</th>
                  <th className="py-2.5 px-2 text-center">Overs</th>
                  <th className="py-2.5 px-2 text-center">Wkts</th>
                  <th className="py-2.5 px-2 text-center">Econ</th>
                  <th className="py-2.5 px-2 text-right">Pts</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#251F11]">
                {entries.map((en) => {
                  const balls = en.ballsBowled > 0 ? en.ballsBowled : oversToBalls(en.overs);
                  const pts = calculateBowlingEntryPoints(en, rules);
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
                      <td className="py-2.5 px-2 text-center font-mono">{en.overs}</td>
                      <td className="py-2.5 px-2 text-center font-semibold text-white">{en.wickets}</td>
                      <td className="py-2.5 px-2 text-center font-mono">{formatDecimal2(calculateEconomyRate(en.runsConceded, balls))}</td>
                      <td className="py-2.5 px-2 text-right font-mono text-zinc-200">
                        {pts !== null ? formatPointsDisplay(pts) : 'Pending'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {confirmDeleteId === en.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => handleDelete(en)} className="px-2 py-1 text-[10px] font-bold bg-rose-600 text-white rounded cursor-pointer">Delete</button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-1.5 py-1 text-[10px] text-zinc-400 cursor-pointer">Cancel</button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => handleEdit(en)} className="p-1 text-zinc-400 hover:text-[#F5D76E] cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => setConfirmDeleteId(en.id)} className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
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

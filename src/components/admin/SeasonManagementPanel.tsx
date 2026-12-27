import { useState } from 'react';
import { CheckCircle2, Clock, Plus } from 'lucide-react';
import {
  getUnifiedSeasonsForFormat,
  upsertManagedSeason,
} from '../../engine/playerRankingEngine';
import { generateId } from '../../storage/fccStorage';
import { FCCDatabase, TournamentFormat, TournamentStatus } from '../../types/fcc';

interface SeasonManagementPanelProps {
  db: FCCDatabase;
  onUpdateDb: (nextDb: FCCDatabase) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function SeasonManagementPanel({
  db,
  onUpdateDb,
  onSuccess,
  onError,
}: SeasonManagementPanelProps) {
  const [format, setFormat] = useState<TournamentFormat>('BIG');
  const [seasonNumber, setSeasonNumber] = useState<number>(1);
  const [name, setName] = useState('');
  const [status, setStatus] = useState<TournamentStatus>('active');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));

  const bigSeasons = getUnifiedSeasonsForFormat(db, 'BIG');
  const miniSeasons = getUnifiedSeasonsForFormat(db, 'MINI');

  const handleAddSeason = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(seasonNumber) || seasonNumber < 1) {
      return onError('Season number must be a positive integer.');
    }
    const nextDb = upsertManagedSeason(db, {
      id: generateId('season'),
      seasonNumber,
      name: name.trim() || `Season ${seasonNumber} (${format})`,
      format,
      status,
      startDate,
      endDate: status === 'completed' ? startDate : undefined,
    });
    onUpdateDb(nextDb);
    setName('');
    onSuccess(`Saved Season S-${seasonNumber} (${format}) as ${status}. Eligibility counts updated.`);
  };

  const toggleStatus = (fmt: TournamentFormat, sNum: number, curName: string, curDate: string, curStatus: TournamentStatus) => {
    const nextStatus: TournamentStatus = curStatus === 'completed' ? 'active' : 'completed';
    const nextDb = upsertManagedSeason(db, {
      id: generateId('season'),
      seasonNumber: sNum,
      name: curName,
      format: fmt,
      status: nextStatus,
      startDate: curDate || new Date().toISOString().slice(0, 10),
      endDate: nextStatus === 'completed' ? new Date().toISOString().slice(0, 10) : undefined,
    });
    onUpdateDb(nextDb);
    onSuccess(`Season S-${sNum} (${fmt}) marked ${nextStatus}.`);
  };

  const renderTable = (
    fmt: TournamentFormat,
    list: ReturnType<typeof getUnifiedSeasonsForFormat>
  ) => (
    <div className="border border-[#3D3214] rounded-lg bg-[#0E0E10] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#3D3214] flex items-center justify-between">
        <h4 className="text-sm font-bold text-white">{fmt} Format Seasons ({list.length})</h4>
        <span className="text-xs text-zinc-400">
          Completed: <strong className="text-[#F5D76E]">{list.filter((s) => s.status === 'completed').length}</strong>
        </span>
      </div>
      {list.length === 0 ? (
        <div className="p-6 text-center text-xs text-zinc-500">No seasons tracked yet for {fmt} format.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[460px]">
            <thead>
              <tr className="bg-[#15130E] text-[#D4AF37] uppercase border-b border-[#3D3214]">
                <th className="py-2 px-3">Season</th>
                <th className="py-2 px-3">Name</th>
                <th className="py-2 px-3 text-center">Batting</th>
                <th className="py-2 px-3 text-center">Bowling</th>
                <th className="py-2 px-3 text-center">Status</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#251F11] tabular-nums">
              {list.map((s) => {
                const batCount = (db.battingEntries ?? []).filter(
                  (e) => e.format === fmt && e.seasonNumber === s.seasonNumber
                ).length;
                const bowlCount = (db.bowlingEntries ?? []).filter(
                  (e) => e.format === fmt && e.seasonNumber === s.seasonNumber
                ).length;
                return (
                  <tr key={`${fmt}-${s.seasonNumber}`} className="hover:bg-[#19160E]">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#F5D76E]">S-{s.seasonNumber}</td>
                    <td className="py-2.5 px-3 text-white">{s.name}</td>
                    <td className="py-2.5 px-3 text-center text-zinc-300">{batCount}</td>
                    <td className="py-2.5 px-3 text-center text-zinc-300">{bowlCount}</td>
                    <td className="py-2.5 px-3 text-center">
                      {s.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10.5px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10.5px] font-bold">
                          <Clock className="w-3 h-3" /> Active
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleStatus(fmt, s.seasonNumber, s.name, s.startDate, s.status)}
                        className="px-2.5 py-1 text-[11px] font-semibold rounded border border-[#4A3B17] text-[#F5D76E] hover:border-[#D4AF37] cursor-pointer"
                      >
                        Mark {s.status === 'completed' ? 'Active' : 'Completed'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <form onSubmit={handleAddSeason} className="border border-[#3D3214] rounded-lg bg-[#111113] p-5 space-y-4">
        <h3 className="text-base font-bold text-[#F0D27A] flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Add or Update Season
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-300 mb-1">Format</label>
            <select value={format} onChange={(e) => setFormat(e.target.value as TournamentFormat)} className="w-full h-9 px-2.5 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md">
              <option value="BIG">BIG Format</option>
              <option value="MINI">MINI Format</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-300 mb-1">Season #</label>
            <input type="number" min={1} value={seasonNumber} onChange={(e) => setSeasonNumber(Math.max(1, Number(e.target.value) || 1))} className="w-full h-9 px-2.5 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-300 mb-1">Season Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. FCC Season 1" className="w-full h-9 px-2.5 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-300 mb-1">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as TournamentStatus)} className="w-full h-9 px-2.5 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md">
              <option value="active">Active</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-300 mb-1">Start Date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full h-9 px-2.5 text-xs bg-[#0B0B0D] text-white border border-[#4A3B17] rounded-md" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="px-5 py-2 text-xs font-bold rounded-md bg-[#D4AF37] text-black hover:bg-[#F5D76E] cursor-pointer">
            Save Season
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {renderTable('BIG', bigSeasons)}
        {renderTable('MINI', miniSeasons)}
      </div>
    </div>
  );
}

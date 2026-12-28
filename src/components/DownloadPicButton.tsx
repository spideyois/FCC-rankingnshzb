import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Image as ImageIcon, Loader2, X } from 'lucide-react';
import {
  buildPosterFilename,
  generateRankingPosterDataUrl,
  getPosterFrameHint,
  PosterConfig,
  PosterLimit,
  triggerPngDownload,
} from '../engine/posterGenerator';

interface DownloadPicButtonProps {
  /** Builds the PosterConfig directly from the exact currently rendered ranking data (zero recalculation). */
  getConfig: (limit: PosterLimit) => PosterConfig;
  totalCount: number;
  variant?: 'blue' | 'red';
  disabled?: boolean;
}

const LIMIT_OPTIONS: { value: PosterLimit; label: string }[] = [
  { value: 'all', label: 'Full List' },
  { value: 5, label: 'Top 5' },
  { value: 10, label: 'Top 10' },
  { value: 15, label: 'Top 15' },
  { value: 20, label: 'Top 20' },
];

export function DownloadPicButton({
  getConfig,
  totalCount,
  variant = 'blue',
  disabled = false,
}: DownloadPicButtonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLimit, setSelectedLimit] = useState<PosterLimit>('all');
  const [generating, setGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState('fcc-ranking.png');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setModalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const openAndGenerate = async (limit: PosterLimit) => {
    setMenuOpen(false);
    setSelectedLimit(limit);
    setModalOpen(true);
    setGenerating(true);
    setErrorMsg(null);
    try {
      const cfg = getConfig(limit);
      const url = await generateRankingPosterDataUrl(cfg);
      setPreviewUrl(url);
      setFilename(buildPosterFilename(cfg));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate ranking image.'
      );
      setPreviewUrl(null);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    triggerPngDownload(previewUrl, filename);
  };

  const btnClass =
    variant === 'red'
      ? 'bg-[#210D12] border border-[#D4AF37]/45 text-[#FEF3C7] hover:border-[#F5D76E] hover:bg-[#2C1018]'
      : 'bg-[#0D214A] border border-[#D4AF37]/50 text-[#FEF3C7] hover:border-[#F5D76E] hover:bg-[#143069]';

  const dropdownClass =
    variant === 'red'
      ? 'bg-[#190A0E] border border-[#D4AF37]/40'
      : 'bg-[#081533] border border-[#D4AF37]/42';

  return (
    <>
      <div ref={menuRef} className="relative ml-auto shrink-0">
        <button
          type="button"
          disabled={disabled || totalCount === 0}
          onClick={() => setMenuOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className={`inline-flex items-center gap-1.5 h-[28px] px-2.5 sm:px-3 rounded-[5px] text-[10.5px] sm:text-[11px] font-bold tracking-wide leading-none transition-all whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-[inset_0_1px_0_rgba(245,215,110,0.2)] ${btnClass}`}
        >
          <ImageIcon className="w-3.5 h-3.5 text-[#F5D76E] shrink-0" />
          <span>Download as Pic</span>
          <ChevronDown
            className={`w-3 h-3 text-[#F5D76E] transition-transform duration-150 ${
              menuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Download ranking image options"
            className={`absolute right-0 mt-1.5 w-[198px] rounded-[8px] p-1.5 z-50 backdrop-blur-md shadow-[0_18px_40px_-10px_rgba(0,0,0,0.9)] ${dropdownClass}`}
          >
            {LIMIT_OPTIONS.map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                role="menuitem"
                onClick={() => openAndGenerate(opt.value)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-left text-[12px] font-semibold text-[#F8FAFC] hover:bg-[#D4AF37]/20 hover:text-[#FEF3C7] transition-colors cursor-pointer"
              >
                <span>{opt.label}</span>
                <span className="text-[10px] font-medium text-[#F5D76E]/80 whitespace-nowrap">
                  {getPosterFrameHint(opt.value)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Responsive Preview & Direct PNG Download Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Ranking Image Preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="w-full max-w-4xl max-h-[92vh] rounded-[12px] border border-[#D4AF37]/45 bg-[#071022] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3 border-b border-white/10 bg-[#0B1B3B] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <ImageIcon className="w-4 h-4 text-[#F5D76E] shrink-0" />
                <span className="text-sm sm:text-base font-bold text-white truncate">
                  Ranking Poster Preview
                </span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close preview"
                className="p-1.5 rounded-md text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Limit Switcher */}
            <div className="px-4 sm:px-5 py-2.5 border-b border-white/10 bg-[#081530] flex flex-wrap items-center gap-1.5">
              {LIMIT_OPTIONS.map((opt) => {
                const active = selectedLimit === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => openAndGenerate(opt.value)}
                    className={`h-[28px] px-2.5 rounded-[5px] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-[#B8860B] to-[#D4AF37] text-[#090806]'
                        : 'bg-black/35 border border-white/15 text-zinc-200 hover:border-[#D4AF37]/60 hover:text-[#FEF3C7]'
                    }`}
                  >
                    {opt.label}
                    <span className={`ml-1 text-[9.5px] font-semibold ${active ? 'text-[#090806]/75' : 'text-zinc-400'}`}>
                      ({getPosterFrameHint(opt.value)})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Poster Preview */}
            <div className="flex-1 overflow-auto p-3 sm:p-5 bg-[#040812] flex items-start justify-center min-h-[240px]">
              {generating ? (
                <div className="my-auto flex flex-col items-center gap-2.5 text-blue-200/85 py-12">
                  <Loader2 className="w-7 h-7 animate-spin text-[#F5D76E]" />
                  <span className="text-xs sm:text-sm font-medium">
                    Generating high-resolution PNG poster…
                  </span>
                </div>
              ) : errorMsg ? (
                <div className="my-auto text-center py-12 text-rose-300 text-sm">
                  {errorMsg}
                </div>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt="FCC Ranking Poster Preview"
                  className="max-w-full h-auto rounded-[8px] border border-white/10 shadow-2xl"
                />
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-5 py-3 border-t border-white/10 bg-[#0B1B3B] flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-[11px] text-blue-200/75 truncate max-w-[60%]">
                {filename}
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-[34px] px-3.5 rounded-[6px] border border-white/20 text-xs font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={!previewUrl || generating}
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 h-[34px] px-4 rounded-[6px] bg-gradient-to-r from-[#B8860B] via-[#D4AF37] to-[#F5D76E] text-[#090806] text-xs font-extrabold uppercase tracking-wide hover:brightness-105 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

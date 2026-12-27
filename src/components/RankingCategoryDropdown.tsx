import { useEffect, useRef, useState } from 'react';
import { Award, Check, ChevronDown, Shield, Target, Trophy } from 'lucide-react';
import { RankingCategory } from '../types/players';

export type RankingHeadingVariant = 'blue' | 'red' | 'theme';

interface RankingCategoryDropdownProps {
  value: RankingCategory;
  onChange: (category: RankingCategory) => void;
  variant?: RankingHeadingVariant;
}

const OPTIONS: {
  id: RankingCategory;
  headingText: string;
  label: string;
  subtitle: string;
  icon: typeof Shield;
}[] = [
  {
    id: 'team',
    headingText: 'FCC TEAM RANKING',
    label: 'FCC Team Ranking',
    subtitle: 'Official BIG, MINI & COMBINED team standings',
    icon: Shield,
  },
  {
    id: 'batting',
    headingText: 'FCC BATTING RANKING',
    label: 'FCC Batting Ranking',
    subtitle: 'Run points, milestones, SR & cumulative ratings',
    icon: Award,
  },
  {
    id: 'bowling',
    headingText: 'FCC BOWLING RANKING',
    label: 'FCC Bowling Ranking',
    subtitle: 'Independent wickets, economy & career ratings',
    icon: Target,
  },
  {
    id: 'allrounder',
    headingText: 'FCC ALL-ROUNDER RANKING',
    label: 'FCC All-rounder Ranking',
    subtitle: 'Batting Rating × Bowling Rating combined',
    icon: Trophy,
  },
];

export function RankingCategoryDropdown({
  value,
  onChange,
  variant = 'theme',
}: RankingCategoryDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const current = OPTIONS.find((o) => o.id === value) ?? OPTIONS[0];

  const boxClass =
    variant === 'blue'
      ? 'bg-gradient-to-b from-[#1D4ED8]/50 via-[#173E9F]/45 to-[#102A6B]/55 border border-[#3B82F6]/65 text-[#EFF6FF] shadow-[inset_0_1px_0_rgba(147,197,253,0.32),0_0_24px_-6px_rgba(59,130,246,0.58)] hover:border-[#60A5FA] hover:from-[#1D4ED8]/60 hover:to-[#102A6B]/65 focus:ring-[#60A5FA]'
      : variant === 'red'
        ? 'bg-gradient-to-b from-[#3A141D] to-[#240C13] border border-[#88283B] text-[#FDE2E7] shadow-[inset_0_1px_0_rgba(253,164,175,0.2)] hover:border-[#DC2646] focus:ring-[#DC2646]'
        : 'fcc-heading-badge focus:ring-[var(--site-accent)]';

  const arrowWrapClass =
    variant === 'blue'
      ? 'bg-[#60A5FA]/15 border border-[#60A5FA]/35 text-[#DBEAFE]'
      : variant === 'red'
        ? 'bg-[#FDA4AF]/12 border border-[#FDA4AF]/25 text-[#FDE2E7]'
        : 'bg-black/15 border border-black/20 text-current';

  const menuClass =
    variant === 'blue'
      ? 'bg-[#081533] border border-[#3B82F6]/55 shadow-[0_18px_42px_-12px_rgba(0,0,0,0.8),0_0_22px_-8px_rgba(59,130,246,0.5)]'
      : variant === 'red'
        ? 'bg-[#1B0A0E] border border-[#7F2436] shadow-[0_18px_42px_-12px_rgba(0,0,0,0.85)]'
        : 'bg-[var(--site-surface-solid)] border border-[var(--site-border)] shadow-[0_18px_42px_-12px_rgba(0,0,0,0.7)]';

  const selectedItemClass =
    variant === 'blue'
      ? 'bg-[#2563EB]/25 border border-[#60A5FA]/50 text-white'
      : variant === 'red'
        ? 'bg-[#B91C3C]/25 border border-[#DC2646]/45 text-[#FDE2E7]'
        : 'bg-[var(--site-accent-soft)] border border-[var(--site-border)] text-[var(--site-accent-bright)]';

  const selectedIconClass =
    variant === 'blue'
      ? 'bg-[#2563EB] text-white'
      : variant === 'red'
        ? 'bg-[#B91C3C] text-white'
        : 'theme-active-accent';

  const unselectedIconClass =
    variant === 'blue'
      ? 'bg-[#102A5E] text-[#93C5FD]'
      : variant === 'red'
        ? 'bg-[#2B1016] text-[#FDA4AF]'
        : 'bg-[var(--site-surface-alt)] text-[var(--site-text-muted)]';

  return (
    <div ref={containerRef} className="relative w-full max-w-[460px] mx-auto">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Ranking category: ${current.label}. Click to switch.`}
        className={`relative w-full min-h-[48px] sm:min-h-[54px] rounded-[8px] py-2.5 sm:py-3 pl-9 pr-11 sm:pl-14 sm:pr-14 flex items-center justify-center transition-all duration-150 focus:outline-none focus:ring-2 cursor-pointer ${boxClass}`}
      >
        <h1
          className={`font-sans font-extrabold uppercase leading-none whitespace-nowrap truncate ${
            current.id === 'allrounder'
              ? 'text-[13.5px] min-[390px]:text-[15.5px] sm:text-[20px] tracking-[0.04em] sm:tracking-[0.06em]'
              : 'text-[16px] min-[390px]:text-[18px] sm:text-[22px] tracking-[0.06em] sm:tracking-[0.08em]'
          }`}
        >
          {current.headingText}
        </h1>
        <span
          className={`absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 w-6 h-6 sm:w-7 sm:h-7 rounded-[5px] flex items-center justify-center ${arrowWrapClass}`}
          aria-hidden="true"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="FCC Ranking categories"
          className={`absolute left-1/2 -translate-x-1/2 mt-2 w-full max-w-[400px] z-50 rounded-[8px] p-1.5 backdrop-blur-md ${menuClass}`}
        >
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = opt.id === value;
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[6px] text-left transition-colors cursor-pointer ${
                  selected
                    ? selectedItemClass
                    : variant === 'blue'
                      ? 'border border-transparent text-blue-50 hover:bg-[#1D4ED8]/20'
                      : variant === 'red'
                        ? 'border border-transparent text-rose-50 hover:bg-[#B91C3C]/18'
                        : 'border border-transparent text-[var(--site-text)] hover:bg-[var(--site-row-hover)]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-[5px] flex items-center justify-center shrink-0 ${
                      selected ? selectedIconClass : unselectedIconClass
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold truncate">
                      {opt.label}
                    </div>
                    <div
                      className={`text-[11px] truncate ${
                        variant === 'blue'
                          ? 'text-blue-200/75'
                          : variant === 'red'
                            ? 'text-rose-200/65'
                            : 'text-[var(--site-text-muted)]'
                      }`}
                    >
                      {opt.subtitle}
                    </div>
                  </div>
                </div>
                {selected && <Check className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

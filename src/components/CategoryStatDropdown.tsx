import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import {
  getStatCategoryHeading,
  type StatCategoryOption,
} from '../engine/statsCategoryEngine';

interface CategoryStatDropdownProps {
  /** Official FCC heading displayed ONLY when the default official ranking option is selected. */
  headingText: string;
  /** Live format & season subtitle shown cleanly beneath the dynamic heading (e.g. "BIG FORMAT | LATEST"). */
  formatSeasonSubtitle?: string;
  options: StatCategoryOption[];
  selectedId: string;
  onChange: (id: string) => void;
  variant?: 'blue' | 'red' | 'theme';
}

export function CategoryStatDropdown({
  headingText,
  formatSeasonSubtitle,
  options,
  selectedId,
  onChange,
  variant = 'blue',
}: CategoryStatDropdownProps) {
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

  const current = options.find((o) => o.id === selectedId) ?? options[0];
  const dynamicHeading = getStatCategoryHeading(headingText, current);

  const grouped = useMemo(() => {
    const groups: { name: string; items: StatCategoryOption[] }[] = [];
    const idxMap = new Map<string, number>();
    for (const opt of options) {
      let idx = idxMap.get(opt.group);
      if (idx === undefined) {
        idx = groups.length;
        idxMap.set(opt.group, idx);
        groups.push({ name: opt.group, items: [] });
      }
      groups[idx].items.push(opt);
    }
    return groups;
  }, [options]);

  // Responsive dynamic heading size based on character length so headings feel bold and fit cleanly without awkward wrapping
  const headingSizeClass =
    dynamicHeading.length >= 29
      ? 'text-[13.5px] min-[390px]:text-[15px] sm:text-[18.5px] tracking-[0.03em] sm:tracking-[0.045em]'
      : dynamicHeading.length >= 24
        ? 'text-[15.5px] min-[390px]:text-[17px] sm:text-[20.5px] tracking-[0.04em] sm:tracking-[0.055em]'
        : dynamicHeading.length >= 19
          ? 'text-[17.5px] min-[390px]:text-[19.5px] sm:text-[23.5px] tracking-[0.05em] sm:tracking-[0.07em]'
          : 'text-[20px] min-[390px]:text-[22px] sm:text-[26px] tracking-[0.06em] sm:tracking-[0.08em]';

  // Subtle dark & blue glamour title box with minimal golden border detail
  const boxClass =
    variant === 'red'
      ? 'bg-gradient-to-b from-[#2A0F17] via-[#1C0A10] to-[#13060A] border border-[#D4AF37]/42 text-[#FFF1F2] shadow-[inset_0_1px_0_rgba(212,175,55,0.22),0_12px_28px_-12px_rgba(0,0,0,0.82),0_0_20px_-10px_rgba(185,28,60,0.48)] hover:border-[#D4AF37]/72 focus:ring-[#D4AF37]/60'
      : 'bg-gradient-to-b from-[#102552] via-[#0B1A3B] to-[#060F24] border border-[#D4AF37]/46 text-[#F8FAFC] shadow-[inset_0_1px_0_rgba(212,175,55,0.26),0_12px_30px_-12px_rgba(0,0,0,0.84),0_0_22px_-10px_rgba(37,99,235,0.52)] hover:border-[#D4AF37]/78 focus:ring-[#D4AF37]/65';

  const arrowWrapClass =
    'bg-[#D4AF37]/12 border border-[#D4AF37]/40 text-[#F5D76E]';

  const menuClass =
    variant === 'red'
      ? 'bg-[#12070B] border border-[#D4AF37]/42 shadow-[0_26px_60px_-12px_rgba(0,0,0,0.94),0_0_26px_-12px_rgba(185,28,60,0.42)]'
      : 'bg-[#061026] border border-[#D4AF37]/44 shadow-[0_26px_60px_-12px_rgba(0,0,0,0.95),0_0_26px_-12px_rgba(37,99,235,0.46)]';

  const selectedCardClass =
    variant === 'red'
      ? 'bg-gradient-to-r from-[#2D1018] via-[#220C12] to-[#1A090E] border-[#D4AF37]/75 shadow-[inset_0_1px_0_rgba(245,215,110,0.22),0_0_16px_-8px_rgba(212,175,55,0.55)]'
      : 'bg-gradient-to-r from-[#132C63] via-[#0F234E] to-[#0B1A3A] border-[#D4AF37]/78 shadow-[inset_0_1px_0_rgba(245,215,110,0.24),0_0_16px_-8px_rgba(212,175,55,0.58)]';

  const unselectedCardClass =
    variant === 'red'
      ? 'bg-[#1A0B10]/90 border-white/10 hover:bg-[#240F16] hover:border-[#D4AF37]/38 active:scale-[0.99]'
      : 'bg-[#0B1B3B]/80 border-[#1E3A8A]/55 hover:bg-[#112652] hover:border-[#D4AF37]/40 active:scale-[0.99]';

  // Keep prop referenced cleanly without displaying subtitle text inside the title box
  void formatSeasonSubtitle;

  return (
    <div ref={containerRef} className="relative w-full max-w-[540px] mx-auto">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${dynamicHeading}. Click to choose ranking category.`}
        className={`group relative w-full min-h-[60px] sm:min-h-[68px] rounded-[10px] py-3 sm:py-3.5 px-12 sm:px-14 flex items-center justify-center transition-all duration-200 focus:outline-none focus:ring-2 cursor-pointer overflow-hidden ${boxClass}`}
      >
        {/* Minimal top golden hairline highlight */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-8 right-8 h-[1px] bg-gradient-to-r from-transparent via-[#F5D76E]/70 to-transparent"
        />
        {/* Subtle bottom depth accent */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-0 left-12 right-12 h-[1px] bg-gradient-to-r from-transparent ${
            variant === 'red' ? 'via-[#DC2646]/50' : 'via-[#3B82F6]/50'
          } to-transparent`}
        />

        <span
          className={`font-sans font-extrabold uppercase leading-[1.15] text-center max-w-full ${headingSizeClass}`}
          style={{ textWrap: 'balance' }}
        >
          {dynamicHeading}
        </span>

        <span
          className={`absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-[6px] flex items-center justify-center transition-colors group-hover:border-[#F5D76E]/75 ${arrowWrapClass}`}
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
          aria-label={`${headingText} categories`}
          className={`absolute left-1/2 -translate-x-1/2 mt-2.5 w-[min(94vw,460px)] max-h-[68vh] sm:max-h-[440px] overflow-y-auto overscroll-contain z-50 rounded-[12px] p-2.5 sm:p-3 backdrop-blur-lg scroll-smooth ${menuClass}`}
        >
          {grouped.map((group, gIdx) => (
            <div
              key={group.name}
              className={gIdx > 0 ? 'mt-3.5 pt-3 border-t border-white/10' : ''}
            >
              <div className="px-1.5 pb-2 flex items-center gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-[0.13em] text-[#F5D76E]">
                  {group.name}
                </span>
                <span
                  aria-hidden="true"
                  className="flex-1 h-[1px] bg-gradient-to-r from-[#D4AF37]/35 to-transparent"
                />
              </div>

              <div className="flex flex-col gap-2">
                {group.items.map((opt) => {
                  const selected = opt.id === selectedId;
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
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-[9px] border text-left transition-all duration-150 cursor-pointer ${
                        selected ? selectedCardClass : unselectedCardClass
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[13.5px] sm:text-[14px] font-bold leading-snug ${
                            selected ? 'text-[#FEF3C7]' : 'text-[#F8FAFC]'
                          }`}
                        >
                          {opt.label}
                        </div>
                        <div
                          className={`text-[11.5px] sm:text-[12px] leading-snug mt-1 ${
                            selected ? 'text-[#FDE68A]/75' : 'text-[#CBD5E1]/78'
                          }`}
                        >
                          {opt.description}
                        </div>
                      </div>

                      {selected && (
                        <span className="w-6 h-6 rounded-full bg-[#D4AF37]/20 border border-[#F5D76E]/75 flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 text-[#F5D76E] stroke-[2.75]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

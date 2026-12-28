interface BoxThemeToggleProps {
  mode: 'general' | 'team';
  onChange: (mode: 'general' | 'team') => void;
  variant?: 'blue' | 'red' | 'theme';
}

export function BoxThemeToggle({
  mode,
  onChange,
  variant = 'blue',
}: BoxThemeToggleProps) {
  const wrapClass =
    variant === 'red'
      ? 'bg-[#12080A] border border-[#5C1D28]'
      : variant === 'blue'
        ? 'bg-black/35 border border-[#3B82F6]/35'
        : 'bg-[var(--site-surface)] border border-[var(--site-border)]';

  const activeGeneralClass =
    variant === 'red'
      ? 'bg-[#B91C3C] text-[#FEF3C7] shadow-[0_0_10px_-2px_rgba(220,38,70,0.65)]'
      : 'bg-[#1D4ED8] text-[#FDE68A] shadow-[0_0_10px_-2px_rgba(37,99,235,0.75)]';

  const activeTeamClass =
    'bg-gradient-to-r from-[#B8860B] to-[#D4AF37] text-[#090806] shadow-[0_0_10px_-2px_rgba(212,175,55,0.75)]';

  const inactiveClass =
    variant === 'blue' || variant === 'red'
      ? 'text-zinc-300 hover:text-[#F5D76E]'
      : 'text-[var(--site-text-muted)] hover:text-[var(--site-text)]';

  return (
    <div
      className={`ml-auto inline-flex items-center gap-[2px] p-[2px] rounded-[4px] shrink-0 ${wrapClass}`}
      role="radiogroup"
      aria-label="Ranking box colour theme"
    >
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'general'}
        onClick={() => onChange('general')}
        className={`inline-flex items-center justify-center rounded-[3px] h-[24px] sm:h-[26px] px-2 sm:px-2.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider leading-none transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
          mode === 'general' ? activeGeneralClass : inactiveClass
        }`}
      >
        GENERAL
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'team'}
        onClick={() => onChange('team')}
        className={`inline-flex items-center justify-center rounded-[3px] h-[24px] sm:h-[26px] px-2 sm:px-2.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider leading-none transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
          mode === 'team' ? activeTeamClass : inactiveClass
        }`}
      >
        TEAM THEME
      </button>
    </div>
  );
}

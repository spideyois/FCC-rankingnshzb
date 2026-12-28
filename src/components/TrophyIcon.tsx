import { useState } from 'react';
import { TournamentFormat } from '../types/fcc';

export const BIG_TROPHY_IMAGE = '/src/assets/images/trophy_big_format_1798456700058.jpg';
export const MINI_TROPHY_IMAGE = '/src/assets/images/trophy_mini_format_1798456700650.jpg';
export const TROPHY_CABINET_BACKDROP = '/src/assets/images/trophy_cabinet_backdrop_1798456700193.jpg';
export const TEAM_HERO_STAGE_IMAGE = '/src/assets/images/team_hero_stage_1798456700110.jpg';

interface TrophyIconProps {
  format: TournamentFormat;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  title?: string;
}

const SIZE_CLASSES: Record<NonNullable<TrophyIconProps['size']>, string> = {
  sm: 'w-10 h-13',
  md: 'w-14 h-[74px]',
  lg: 'w-20 h-[106px]',
  xl: 'w-28 h-[148px]',
};

/**
 * Renders distinct bespoke studio trophy imagery for Big Format and Mini Format titles.
 * Uses `mix-blend-lighten` so the dark obsidian studio background vanishes seamlessly
 * on dark surfaces with pure metallic golden (BIG) or gold-amethyst (MINI) radiance.
 */
export function TrophyIcon({
  format,
  size = 'md',
  className = '',
  title,
}: TrophyIconProps) {
  const [failed, setFailed] = useState(false);
  const src = format === 'BIG' ? BIG_TROPHY_IMAGE : MINI_TROPHY_IMAGE;
  const label = title || (format === 'BIG' ? 'Big Format Championship Trophy' : 'Mini Format Championship Trophy');

  const glowStyle =
    format === 'BIG'
      ? { filter: 'drop-shadow(0 6px 14px rgba(212, 175, 55, 0.42)) drop-shadow(0 0 8px rgba(245, 215, 110, 0.24))' }
      : { filter: 'drop-shadow(0 6px 14px rgba(168, 85, 247, 0.42)) drop-shadow(0 0 8px rgba(212, 175, 55, 0.28))' };

  if (failed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} inline-flex items-center justify-center shrink-0 select-none ${className}`}
        title={label}
        role="img"
        aria-label={label}
      >
        <svg viewBox="0 0 48 64" className="w-full h-full" style={glowStyle}>
          {format === 'BIG' ? (
            <>
              <path
                d="M14 12 H34 V26 C34 33 29 38 24 38 C19 38 14 33 14 26 Z"
                fill="#D4AF37"
                stroke="#F5D76E"
                strokeWidth="1.5"
              />
              <path d="M14 16 C8 16 7 25 14 27" fill="none" stroke="#F5D76E" strokeWidth="2.2" />
              <path d="M34 16 C40 16 41 25 34 27" fill="none" stroke="#F5D76E" strokeWidth="2.2" />
              <rect x="21" y="38" width="6" height="10" fill="#B89128" />
              <rect x="14" y="48" width="20" height="8" rx="1.5" fill="#1E1B24" stroke="#D4AF37" strokeWidth="1.2" />
              <rect x="17" y="21" width="14" height="4" rx="1" fill="#1D4ED8" />
            </>
          ) : (
            <>
              <polygon points="24,8 37,24 29,42 19,42 11,24" fill="#D9C598" stroke="#C084FC" strokeWidth="1.5" />
              <polygon points="24,15 30,24 24,33 18,24" fill="#9333EA" />
              <rect x="15" y="44" width="18" height="10" rx="2" fill="#1A1326" stroke="#C084FC" strokeWidth="1.2" />
            </>
          )}
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      title={label}
    >
      <img
        src={src}
        alt={label}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain mix-blend-lighten transition-transform duration-200"
        style={glowStyle}
      />
    </div>
  );
}

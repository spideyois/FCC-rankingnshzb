import { useState } from 'react';
import { Team } from '../types/fcc';

interface TeamCrestProps {
  team: Pick<Team, 'name' | 'shortCode' | 'primaryColor' | 'secondaryColor' | 'logoUrl'>;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-7 h-7', text: 'text-[10px]' },
  md: { box: 'w-9 h-9', text: 'text-xs' },
  lg: { box: 'w-12 h-12', text: 'text-sm' },
  xl: { box: 'w-16 h-16', text: 'text-lg' },
};

export function TeamCrest({ team, size = 'md', className = '' }: TeamCrestProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { box, text } = SIZE_MAP[size];

  if (team.logoUrl && !imgFailed) {
    return (
      <div
        className={`${box} rounded-md overflow-hidden shrink-0 bg-black flex items-center justify-center ${className}`}
        style={{
          border: `1.5px solid ${team.secondaryColor || '#D4AF37'}`,
        }}
      >
        <img
          src={team.logoUrl}
          alt={`${team.name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const primary = team.primaryColor || '#18181B';
  const secondary = team.secondaryColor || '#D4AF37';
  const code = (team.shortCode || team.name.slice(0, 2)).toUpperCase().slice(0, 4);

  return (
    <div
      className={`${box} shrink-0 relative flex items-center justify-center select-none ${className}`}
      aria-label={`${team.name} crest`}
    >
      <svg viewBox="0 0 40 44" className="w-full h-full" aria-hidden="true">
        <path
          d="M20 2 L37 8.5 V22 C37 31.8 29.8 38.6 20 42 C10.2 38.6 3 31.8 3 22 V8.5 Z"
          fill={primary}
          stroke={secondary}
          strokeWidth="1.8"
        />
        <path
          d="M20 5.8 L33.2 10.8 V21.8 C33.2 29.5 27.4 35.1 20 38 C12.6 35.1 6.8 29.5 6.8 21.8 V10.8 Z"
          fill="none"
          stroke={secondary}
          strokeWidth="0.9"
          strokeOpacity="0.55"
        />
      </svg>
      <span
        className={`absolute font-display font-extrabold tracking-wide text-white leading-none ${text}`}
        style={{ paddingBottom: '2px', textShadow: '0 1px 2px rgba(0,0,0,0.65)' }}
      >
        {code}
      </span>
    </div>
  );
}

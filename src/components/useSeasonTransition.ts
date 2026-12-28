import { useRef } from 'react';

/**
 * Tracks the direction of a season transition so ranking rows smoothly slide
 * upward when moving toward newer/LATEST seasons and downward when moving back.
 */
export function useSeasonTransition(seasonOrder: number): 'up' | 'down' | null {
  const prevOrderRef = useRef<number>(seasonOrder);
  const directionRef = useRef<'up' | 'down' | null>(null);

  if (prevOrderRef.current !== seasonOrder) {
    directionRef.current = seasonOrder >= prevOrderRef.current ? 'up' : 'down';
    prevOrderRef.current = seasonOrder;
  }

  return directionRef.current;
}

export function getSeasonOrderFromSnapshot(snapshotValue: string): number {
  if (snapshotValue === 'LATEST') return Number.MAX_SAFE_INTEGER;
  const match = /(\d+)/.exec(snapshotValue);
  return match ? Number.parseInt(match[1], 10) : 0;
}

export function getSeasonTransitionClass(direction: 'up' | 'down' | null): string {
  if (direction === 'up') return 'fcc-season-enter-up';
  if (direction === 'down') return 'fcc-season-enter-down';
  return '';
}

export function getTop3RowClass(
  rank: number | null | undefined,
  variant: 'blue' | 'red' | 'theme' = 'blue'
): string {
  const redMod = variant === 'red' ? ' rank-variant-red' : '';
  if (rank === 1) return `rank-row-1${redMod}`;
  if (rank === 2) return `rank-row-2${redMod}`;
  if (rank === 3) return `rank-row-3${redMod}`;
  return '';
}

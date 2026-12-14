import React, { useEffect, useRef, useState } from 'react';
import styled, { css, keyframes } from 'styled-components';
import { WINTER } from '../../features';

const RESETTLE_MS = 15000; // how long a shaken surface stays bare
const CLUMPS = 12; // the least that fall; wider surfaces drop one per ~30px

interface Props {
  inset?: number; // how far in from the parent's top, left and right edges the surface starts
  shakesOff?: boolean; // hovering, tapping or focusing the parent shakes the snow off it
}

// A strip of settled snow along the top edge of its parent, which must be positioned.
const SnowCap: React.FC<Props> = ({ inset = 0, shakesOff = false }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [bare, setBare] = useState(false);
  const [clumps, setClumps] = useState(CLUMPS);

  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!shakesOff || !parent) return;
    let timer = 0;

    const shake = () => {
      if (timer) return;
      const width = parent.offsetWidth;
      setClumps(Math.max(CLUMPS, Math.round(width / 30)));
      setBare(true);
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        // `rotate`, not `transform`, so it doesn't fight the button's own hover lift. Wide
        // surfaces like project cards wobble less, or the swing at their corners is huge.
        const a = Math.min(3, 450 / Math.max(width, 1));
        const deg = (k: number) => `${(a * k).toFixed(2)}deg`;
        parent.animate?.({ rotate: ['0deg', deg(-1), deg(1), deg(-0.67), deg(0.67), '0deg'] }, { duration: 420 });
      }
      timer = window.setTimeout(() => {
        timer = 0;
        setBare(false);
      }, RESETTLE_MS);
    };

    parent.addEventListener('pointerenter', shake);
    parent.addEventListener('focus', shake);
    return () => {
      window.clearTimeout(timer);
      parent.removeEventListener('pointerenter', shake);
      parent.removeEventListener('focus', shake);
    };
  }, [shakesOff]);

  if (!WINTER) return null;
  return (
    <Surface ref={ref} $inset={inset} aria-hidden="true">
      <Cap $bare={bare} />
      {bare &&
        Array.from({ length: clumps }, (_, i) => (
          <Clump
            key={i}
            style={{
              left: `${((i + 0.5) / clumps) * 100}%`,
              width: 4 + ((i * 5) % 6),
              animationDelay: `${(i * 37) % 160}ms`,
            }}
          />
        ))}
    </Surface>
  );
};

const TILE = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="14"><path fill="#fff" d="M0 5C12 1 24 3 36 4S62 0 78 2s30 4 42 3v5c-6 4-12 3-17 1s-11 3-18 2-9-4-16-2-11 2-17 0-10 3-18 2-9-3-16-2-13 2-20-1z"/></svg>'
);

const Surface = styled.span<{ $inset: number }>`
  position: absolute;
  top: ${({ $inset }) => $inset - 6}px;
  left: ${({ $inset }) => $inset + 1}px;
  right: ${({ $inset }) => $inset + 1}px;
  height: 14px;
  pointer-events: none;
  /* Keeps white snow visible on the light theme. */
  filter: drop-shadow(0 1px 1px rgba(15, 23, 42, 0.3));
`;

// Drops off at once, then settles back slowly.
const Cap = styled.span<{ $bare: boolean }>`
  position: absolute;
  inset: 0;
  border-radius: 8px;
  background: url("data:image/svg+xml,${TILE}") repeat-x;
  transition: opacity 3s ease;

  ${({ $bare }) =>
    $bare &&
    css`
      opacity: 0;
      transform: translateY(12px);
      transition: opacity 0.25s ease, transform 0.25s ease-in;
    `}
`;

const fall = keyframes`
  from { opacity: 1; transform: translateY(0); }
  to { opacity: 0; transform: translateY(90px); }
`;

const Clump = styled.span`
  position: absolute;
  top: 4px;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #fff;
  opacity: 0;
  animation: ${fall} 0.8s ease-in;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export default SnowCap;

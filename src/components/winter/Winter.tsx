import React, { useSyncExternalStore } from 'react';
import styled, { keyframes } from 'styled-components';

// The winter dressing: a snowy horizon with an aurora behind the page, and a string of lights
// along the top.

const LIGHTS_KEY = 'winter-lights';
const LIGHTS_EVENT = 'winter:lights';

// Whether the string lights are on lives in an attribute on <html>: the bulbs follow it from CSS,
// and every switch reads the same value. On unless this visitor switched them off.
const lightsOn = () => document.documentElement.hasAttribute('data-lights');

const setLights = (on: boolean) => {
  document.documentElement.toggleAttribute('data-lights', on);
  window.dispatchEvent(new Event(LIGHTS_EVENT));
};

try {
  setLights(localStorage.getItem(LIGHTS_KEY) !== 'off');
} catch {
  setLights(true);
}

const subscribe = (onChange: () => void) => {
  window.addEventListener(LIGHTS_EVENT, onChange);
  return () => window.removeEventListener(LIGHTS_EVENT, onChange);
};

export const useLights = () => {
  const on = useSyncExternalStore(subscribe, lightsOn);
  const toggle = () => {
    setLights(!on);
    try {
      localStorage.setItem(LIGHTS_KEY, on ? 'off' : 'on');
    } catch {
      /* private mode: the choice lasts for this visit */
    }
  };
  return { on, toggle };
};

const Pine: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <svg viewBox="0 0 60 90" style={{ position: 'absolute', ...style }}>
    <path fill="var(--pine)" d="M27 74h6v14h-6zM30 4 46 32H14zM30 20 52 54H8zM30 38 58 78H2z" />
    <path fill="var(--pine-snow)" d="M30 4 40 21q-5 4-10 0t-10 0zM15 43l5-8q10 8 20 0l5 8q-8 5-15 0t-15 0zM9 68l6-9q15 9 30 0l6 9q-11 6-21 0t-21 0z" />
  </svg>
);

// Behind everything, like the background bots.
export const WinterScene: React.FC = () => (
  <Scene aria-hidden="true">
    <Aurora />
    <Ground>
      <Hills viewBox="0 0 1440 200" preserveAspectRatio="none">
        <path fill="var(--hill-back)" d="M0 90C180 20 340 40 560 90s420 60 600-10 220-40 280-20v140H0z" />
      </Hills>
      <Pine style={{ left: '3%', bottom: '30%', height: '46%' }} />
      <Pine style={{ left: '8%', bottom: '24%', height: '32%' }} />
      <Pine style={{ right: '4%', bottom: '30%', height: '52%' }} />
      <Pine style={{ right: '11%', bottom: '26%', height: '34%' }} />
      <Hills viewBox="0 0 1440 200" preserveAspectRatio="none">
        <path fill="var(--hill-front)" d="M0 140c200-50 380-30 620 10s500 20 820-30v80H0z" />
      </Hills>
    </Ground>
  </Scene>
);

const SEGMENT = 160;
const SEGMENTS = 32; // enough for a 5K-wide window; the rest is clipped
const BULBS = [
  [32, 15],
  [80, 20],
  [128, 15],
];
const COLORS = ['#ffd166', '#ff6b6b', '#64ffda', '#6ea8ff'];

export const StringLights: React.FC = () => (
  <Garland aria-hidden="true">
    {Array.from({ length: SEGMENTS }, (_, s) => (
      <svg key={s} width={SEGMENT} height={44} viewBox={`0 0 ${SEGMENT} 44`}>
        <path d={`M0 6Q80 34 ${SEGMENT} 6`} fill="none" stroke="var(--wire)" strokeWidth="1.5" />
        {BULBS.map(([x, y], b) => {
          const i = s * BULBS.length + b;
          return (
            <g key={x}>
              <rect x={x - 2} y={y} width="4" height="5" fill="var(--wire)" />
              <Bulb
                cx={x}
                cy={y + 10}
                rx="4"
                ry="6"
                style={{ color: COLORS[i % COLORS.length], animationDelay: `${(i % 5) * -0.7}s` }}
              />
            </g>
          );
        })}
      </svg>
    ))}
  </Garland>
);

const Scene = styled.div`
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
`;

const drift = keyframes`
  from { transform: translateX(-6%) skewX(-8deg); }
  to { transform: translateX(6%) skewX(8deg); }
`;

const Aurora = styled.div`
  position: absolute;
  left: -10%;
  right: -10%;
  bottom: 12vh;
  height: 38vh;
  opacity: var(--aurora);
  filter: blur(36px);
  background:
    radial-gradient(40% 60% at 25% 60%, #2dd4a7, transparent),
    radial-gradient(35% 50% at 55% 45%, #3b82f6, transparent),
    radial-gradient(35% 60% at 80% 60%, #8b5cf6, transparent);
  animation: ${drift} 24s ease-in-out infinite alternate;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Ground = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: clamp(110px, 22vh, 210px);
`;

const Hills = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
`;

const Garland = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 5;
  display: flex;
  overflow: hidden;
  pointer-events: none;

  svg {
    flex: none;
  }
`;

const twinkle = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
`;

const Bulb = styled.ellipse`
  fill: currentColor;
  opacity: 0.22;

  :root[data-lights] & {
    opacity: 1;
    filter: drop-shadow(0 0 5px currentColor);
    animation: ${twinkle} 3.5s ease-in-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    :root[data-lights] & {
      animation: none;
    }
  }
`;

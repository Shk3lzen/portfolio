import React, { useEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { useTheme } from '../../theme/ThemeContext';

// Start-up, in ms from the click: it shakes and coughs smoke, then the lights (light mode)
// flicker on, off and on again before they stay on.
const CRANK_MS = 1200;
const FLICKER: [number, 'light' | 'dark'][] = [
  [CRANK_MS, 'light'],
  [CRANK_MS + 140, 'dark'],
  [CRANK_MS + 260, 'light'],
  [CRANK_MS + 380, 'dark'],
  [CRANK_MS + 560, 'light'],
];
const FLICKER_END_MS = CRANK_MS + 600;

// The snowed-in generator that lights up the site: running means the light theme. Running: the
// fan spins and it smokes.
const Generator: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const [starting, setStarting] = useState(false);
  const timers = useRef<number[]>([]);
  const on = theme === 'light';
  const label = on ? 'Turn off the lights' : 'Turn on the lights';

  useEffect(
    () => () => {
      timers.current.forEach(window.clearTimeout);
      document.documentElement.removeAttribute('data-flicker');
    },
    []
  );

  const onClick = () => {
    if (starting) return;
    if (on) {
      setTheme('dark');
      return;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setTheme('light');
      return;
    }
    setStarting(true);
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    // Colours snap during the flicker instead of fading.
    at(CRANK_MS - 20, () => document.documentElement.setAttribute('data-flicker', ''));
    FLICKER.forEach(([ms, next]) => at(ms, () => setTheme(next)));
    at(FLICKER_END_MS, () => {
      document.documentElement.removeAttribute('data-flicker');
      setStarting(false);
    });
  };

  return (
    <Button
      type="button"
      onClick={onClick}
      title={label}
      aria-pressed={on}
      aria-busy={starting || undefined}
      data-running={on || starting || undefined}
      data-starting={starting || undefined}
    >
      <Label>{label}</Label>
      <svg viewBox="0 0 170 150" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <Smoke key={i} cx="136" cy="34" r="9" style={{ animationDelay: `${i * -0.9}s` }} />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <Puff key={i} cx="136" cy="34" r="8" style={{ animationDelay: `${i * 0.25}s` }} />
        ))}
        <path d="M118 62h10q8 0 8-8V42" fill="none" stroke="#7186b5" strokeWidth="8" />
        <path d="M6 146V52q0-12 12-12h92q12 0 12 12v94M6 126h116" fill="none" stroke="#93a8d8" strokeWidth="7" />
        <rect x="14" y="42" width="100" height="38" rx="10" fill="#2f6fe0" />
        <rect x="22" y="50" width="52" height="4" rx="2" fill="#7fb0ff" />
        <path d="M92 48 81 65h8l-3 12 12-17h-8z" fill="#ffc44d" />
        <path d="M12 46q-2-10 12-11 4-9 18-6 12-9 26-2 14-5 22 3 14-2 16 7 10 2 8 9-10 5-20 0-12 5-24 0-14 6-26 1-12 4-32-1z" fill="#fff" />
        <rect x="15" y="84" width="50" height="38" rx="4" fill="#2a3a66" />
        <circle cx="38" cy="103" r="15" fill="none" stroke="#93a8d8" strokeWidth="3" />
        <Fan d="M38 90v26M25 103h26M29 94l18 18M47 94l-18 18" stroke="#93a8d8" strokeWidth="2.5" />
        <rect x="70" y="84" width="42" height="38" rx="4" fill="#eaf0ff" />
        <path d="M76 102a11 11 0 0 1 22 0z" fill="#fff" stroke="#2a3a66" strokeWidth="2" />
        <Needle d="M87 102v-8" stroke="#2a3a66" strokeWidth="2" />
        <Led cx="105" cy="93" r="3.5" />
        <rect x="76" y="108" width="12" height="9" rx="2" fill="#2a3a66" />
        <rect x="93" y="108" width="12" height="9" rx="2" fill="#2a3a66" />
      </svg>
    </Button>
  );
};

const rumble = keyframes`
  0%, 100% { transform: translate(0, 0) rotate(0); }
  20% { transform: translate(-1.5px, 1px) rotate(-1.5deg); }
  40% { transform: translate(1.5px, -1px) rotate(1.5deg); }
  60% { transform: translate(-1px, 0) rotate(-1deg); }
  80% { transform: translate(1px, 1px) rotate(1deg); }
`;

const Button = styled.button`
  &[data-starting] svg {
    transform-origin: 50% 100%;
    animation: ${rumble} 0.16s linear infinite;
  }

  width: 130px;
  padding: 0;
  color: var(--heading);
  font: 600 13px/1.3 'Inter', sans-serif;
  background: none;
  border: none;
  cursor: pointer;

  svg {
    display: block;
    width: 100%;
    overflow: visible;
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 4px;
    border-radius: 8px;
  }

  @media (max-width: 768px) {
    width: 100px;
    font-size: 12px;
  }
`;

const Label = styled.span`
  display: block;
  margin-bottom: 18px;
  white-space: nowrap;
  text-align: left;
`;

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const Fan = styled.path`
  transform-origin: 38px 103px;

  [data-running] & {
    animation: ${spin} 1.2s linear infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    [data-running] & {
      animation: none;
    }
  }
`;

const Needle = styled.path`
  transform-origin: 87px 102px;
  transform: rotate(-60deg);
  transition: transform 0.5s ease;

  [data-running] & {
    transform: rotate(40deg);
  }
`;

const Led = styled.circle`
  fill: #ff8a4c;

  [data-running] & {
    fill: #34d399;
  }
`;

const rise = keyframes`
  from { opacity: 0.5; transform: translateY(0) scale(0.6); }
  to { opacity: 0; transform: translateY(-60px) scale(2); }
`;

const Smoke = styled.circle`
  fill: #a9b4cf;
  opacity: 0;
  filter: blur(3px);
  transform-origin: 136px 34px;

  [data-running] & {
    animation: ${rise} 2.7s ease-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    [data-running] & {
      animation: none;
    }
  }
`;

// Dark, quick puffs coughed out while it starts.
const cough = keyframes`
  0% { opacity: 0; transform: translate(0, 0) scale(0.5); }
  15% { opacity: 0.85; }
  100% { opacity: 0; transform: translate(14px, -70px) scale(2.6); }
`;

const Puff = styled.circle`
  fill: #4b5675;
  opacity: 0;
  filter: blur(2px);
  transform-box: fill-box;
  transform-origin: center;

  [data-starting] & {
    animation: ${cough} 0.9s ease-out infinite;
  }
`;

export default Generator;

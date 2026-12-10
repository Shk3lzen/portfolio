import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';

// Snow drifting down the page background. Behind the content like BackgroundBots, never takes
// clicks, paused in hidden tabs and off for reduced-motion users.

const AREA_PER_FLAKE = 9000; // px² of screen per flake
const MAX_FLAKES = 220;

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number; // px/s
  sway: number; // px/s of sideways drift at its strongest
  phase: number;
  alpha: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

const spawn = (width: number, height: number): Flake => {
  const depth = Math.random(); // 0 = far away, 1 = close: closer flakes are bigger, faster, brighter
  return {
    x: rand(0, width),
    y: rand(0, height),
    radius: 1 + depth * 2,
    speed: 20 + depth * 45,
    sway: rand(6, 20),
    phase: rand(0, Math.PI * 2),
    alpha: 0.2 + depth * 0.45,
  };
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const Snow: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [enabled] = useState(() => !prefersReducedMotion());

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let color = '';
    let frame = 0;
    let last = 0;

    // White flakes would vanish on the light theme, so they take the theme's heading colour.
    const readColor = () => {
      color = getComputedStyle(document.documentElement).getPropertyValue('--heading').trim() || '#fff';
    };

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const prevWidth = width;
      const prevHeight = height;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Stretch the existing snow over the new size so a resize leaves no empty strip.
      if (prevWidth && prevHeight) {
        flakes.forEach((f) => {
          f.x *= width / prevWidth;
          f.y *= height / prevHeight;
        });
      }
      const count = Math.min(MAX_FLAKES, Math.round((width * height) / AREA_PER_FLAKE));
      while (flakes.length < count) flakes.push(spawn(width, height));
      flakes.length = count;
    };

    const loop = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      for (const f of flakes) {
        f.phase += dt;
        f.x += Math.sin(f.phase) * f.sway * dt;
        f.y += f.speed * dt;
        if (f.y > height + f.radius) {
          f.y = -f.radius;
          f.x = rand(0, width);
        }
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      if (!frame && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    readColor();
    resize();
    start();
    const themeObserver = new MutationObserver(readColor);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-retro'],
    });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled]);

  if (!enabled) return null;
  return <Canvas ref={canvasRef} aria-hidden="true" />;
};

const Canvas = styled.canvas`
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: -1;
  pointer-events: none;
`;

export default Snow;

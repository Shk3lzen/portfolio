import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import Generator from './Generator';

// A snowed-in yard at the bottom of the page. Drag (or hold ← →) to push the shovel: it clears the
// ground and rolls what it picks up into a snowball. Push one snowball into another and they
// become a snowman. Fresh snow slowly covers the cleared ground again.

const HEIGHT = 220;
const COL = 4; // px per column of the snow's height map
const BLADE = 26;
const KEY_SPEED = 260; // px/s
const REFILL = 0.5; // px of new snow per second
const PACKING = 0.35; // how much of the cleared snow ends up in the ball
const MAX_R = 30;
const MIN_R = 6; // smaller balls crumble when let go
const TURN = 14; // px the shovel must travel back before it counts as turning round
const MAX_BALLS = 8;

interface Ball {
  x: number;
  r: number;
  angle: number;
}

interface Snowman {
  x: number;
  body: number;
  head: number;
  fromX: number; // where the head jumps up from
  t: number; // 0–1 through that jump
}

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const depthAt = (x: number) => 24 + 6 * Math.sin(x / 70) + 4 * Math.sin(x / 31 + 2);

const SnowYard: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [built, setBuilt] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let snow = new Float32Array(0);
    let balls: Ball[] = [];
    let men: Snowman[] = [];
    let puffs: Puff[] = [];
    let held: Ball | null = null;
    const shovel = { x: 0, target: 0, dir: 1, back: 0, down: false };
    let keyDir = 0;
    let visible = true;
    let frame = 0;
    let last = 0;

    const resize = () => {
      const next = canvas.clientWidth;
      if (!next) return;
      const dpr = window.devicePixelRatio || 1;
      const first = !width;
      const scale = first ? 1 : next / width;
      width = next;
      canvas.width = width * dpr;
      canvas.height = HEIGHT * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const old = snow;
      snow = Float32Array.from({ length: Math.ceil(width / COL) + 1 }, (_, i) =>
        first ? depthAt(i * COL) : old[Math.min(old.length - 1, Math.round(i / scale))]
      );
      if (first) {
        men = [{ x: width * 0.62, body: 27, head: 17, fromX: 0, t: 1 }];
        balls = [
          { x: width * 0.78, r: 12, angle: 1 },
          { x: width * 0.91, r: 22, angle: 0 },
        ];
        shovel.x = width * 0.5;
      } else {
        [...balls, ...men].forEach((o) => (o.x *= scale));
        shovel.x *= scale;
      }
      shovel.target = shovel.x;
    };

    // Snow depth averaged over nearby columns, so cleared edges slope instead of dropping off.
    const surface = (x: number) => {
      const c = Math.round(x / COL);
      let sum = 0;
      for (let i = c - 3; i <= c + 3; i++) sum += snow[clamp(i, 0, snow.length - 1)];
      return sum / 7;
    };

    const puff = (x: number, y: number, count: number) => {
      if (calm) return;
      for (let i = 0; i < count && puffs.length < 120; i++) {
        puffs.push({ x, y, vx: rand(-60, 60) + shovel.dir * 40, vy: rand(-150, -40), r: rand(1, 3), life: rand(0.4, 0.9) });
      }
    };

    const letGo = () => {
      if (!held) return;
      if (held.r >= MIN_R) {
        balls.push(held);
        if (balls.length > MAX_BALLS) balls.shift();
      } else {
        puff(held.x, HEIGHT - 8, 5);
      }
      held = null;
    };

    const stack = (a: Ball, b: Ball) => {
      const body = Math.max(a.r, b.r, 16);
      men.push({ x: b.x, body, head: clamp(Math.min(a.r, b.r), body * 0.55, body * 0.68), fromX: a.x, t: calm ? 1 : 0 });
      const room = Math.max(2, Math.floor(width / 110));
      if (men.length > room) {
        const gone = men.shift()!;
        puff(gone.x, HEIGHT - 40, 24);
      }
      setBuilt((n) => n + 1);
    };

    const push = (dx: number) => {
      const from = shovel.x;
      shovel.x = clamp(shovel.x + dx, BLADE / 2, width - BLADE / 2);
      const moved = shovel.x - from;
      if (!moved) return;

      if (Math.sign(moved) === shovel.dir) shovel.back = 0;
      else shovel.back += Math.abs(moved);
      if (shovel.back > TURN) {
        letGo();
        shovel.dir = -shovel.dir;
        shovel.back = 0;
      }

      // Clear every column the blade passed over, however fast it moved.
      const lo = Math.max(0, Math.floor((Math.min(from, shovel.x) - BLADE / 2) / COL));
      const hi = Math.min(snow.length - 1, Math.ceil((Math.max(from, shovel.x) + BLADE / 2) / COL));
      let cleared = 0;
      for (let i = lo; i <= hi; i++) {
        cleared += snow[i] * COL;
        snow[i] = 0;
      }
      if (cleared > 30) puff(shovel.x + (shovel.dir * BLADE) / 2, HEIGHT - 14, 2);

      // Everything between the old and new position of the blade's front (or the ball on it).
      const reach = () => shovel.x + shovel.dir * (BLADE / 2 + (held ? held.r * 2 : 0));
      const hit = balls.find((b) => {
        const front = reach();
        const start = from + shovel.dir * (BLADE / 2);
        return b.x + b.r > Math.min(start, front) && b.x - b.r < Math.max(start, front);
      });
      if (hit) {
        balls = balls.filter((b) => b !== hit);
        if (held && held.r >= MIN_R) {
          stack(held, hit);
          held = null;
        } else {
          held = hit;
        }
      }
      if (cleared > 0) {
        held = held ?? { x: shovel.x, r: 0, angle: 0 };
        held.r = Math.min(MAX_R, Math.sqrt(held.r ** 2 + (cleared * PACKING) / Math.PI));
      }
      if (held) {
        held.x = clamp(shovel.x + shovel.dir * (BLADE / 2 + held.r), held.r, width - held.r);
        held.angle += moved / Math.max(held.r, 4);
      }
    };

    const drawBall = (x: number, y: number, r: number, angle: number) => {
      const fill = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      fill.addColorStop(0, '#ffffff');
      fill.addColorStop(0.6, '#dfe8fb');
      fill.addColorStop(1, '#94a9d9');
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // Dents, so you can see it roll
      ctx.strokeStyle = 'rgba(120, 144, 200, 0.45)';
      ctx.lineWidth = Math.max(1, r * 0.07);
      for (let i = 0; i < 5; i++) {
        const a = angle + (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.17, a, a + 2);
        ctx.stroke();
      }
    };

    const drawSnowman = (m: Snowman) => {
      const bodyY = HEIGHT - surface(m.x) - m.body * 0.85;
      const headY = bodyY - m.body - m.head * 0.65;
      const ease = 1 - (1 - m.t) ** 2;
      const hx = m.t < 1 ? m.fromX + (m.x - m.fromX) * ease : m.x;
      const startY = HEIGHT - m.head;
      const hy = m.t < 1 ? startY + (headY - startY) * ease - Math.sin(m.t * Math.PI) * 24 : headY;
      drawBall(m.x, bodyY, m.body, 0.4);
      drawBall(hx, hy, m.head, 0);
      if (m.t < 1) return;

      const h = m.head;
      ctx.fillStyle = '#1f2c4d';
      for (const [x, y, r] of [
        [-0.3, -0.2, 0.11],
        [0.3, -0.2, 0.11],
      ]) {
        ctx.beginPath();
        ctx.arc(hx + x * h, hy + y * h, r * h, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const y of [-0.45, -0.05, 0.35]) {
        ctx.beginPath();
        ctx.arc(m.x, bodyY + y * m.body, m.body * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#1f2c4d';
      ctx.lineWidth = Math.max(1, h * 0.09);
      ctx.beginPath();
      ctx.arc(hx, hy + h * 0.2, h * 0.36, 0.35, Math.PI - 0.35);
      ctx.stroke();
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(hx, hy - h * 0.08);
      ctx.lineTo(hx + h * 0.6, hy + h * 0.08);
      ctx.lineTo(hx, hy + h * 0.2);
      ctx.fill();
    };

    const drawShovel = () => {
      const lift = shovel.down ? 0 : 10;
      ctx.save();
      ctx.translate(shovel.x, HEIGHT - 3 - lift);
      ctx.scale(shovel.dir, 1);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#e0a458';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(2, -20);
      ctx.lineTo(-38, -92);
      ctx.stroke();
      ctx.strokeStyle = '#2f6fe0';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-47, -87);
      ctx.lineTo(-29, -97);
      ctx.stroke();
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.moveTo(-9, -26);
      ctx.lineTo(8, -35);
      ctx.quadraticCurveTo(10, -10, 16, 0);
      ctx.lineTo(-4, 0);
      ctx.quadraticCurveTo(-10, -12, -9, -26);
      ctx.fill();
      ctx.restore();
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, HEIGHT);
      men.forEach(drawSnowman);
      for (const b of balls) drawBall(b.x, HEIGHT - surface(b.x) - b.r * 0.85, b.r, b.angle);

      const fill = ctx.createLinearGradient(0, HEIGHT - 40, 0, HEIGHT);
      fill.addColorStop(0, '#dde7fc');
      fill.addColorStop(1, '#8ea4d8');
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT);
      for (let x = 0; x <= width + COL; x += COL) ctx.lineTo(x, HEIGHT - surface(x));
      ctx.lineTo(width + COL, HEIGHT);
      ctx.fill();

      drawShovel();
      if (held) drawBall(held.x, HEIGHT - held.r, held.r, held.angle);
      ctx.fillStyle = '#e8effd';
      for (const p of puffs) {
        ctx.globalAlpha = clamp(p.life * 2, 0, 1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;

      if (keyDir) push(keyDir * KEY_SPEED * dt);
      else if (shovel.down) push(shovel.target - shovel.x);
      for (let i = 0; i < snow.length; i++) {
        snow[i] = Math.min(depthAt(i * COL), snow[i] + REFILL * dt);
      }
      men.forEach((m) => (m.t = Math.min(1, m.t + dt * 2.5)));
      puffs = puffs.filter((p) => (p.life -= dt) > 0);
      for (const p of puffs) {
        p.vy += 500 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      draw();
      frame = requestAnimationFrame(loop);
    };

    // Only runs while the yard is on screen in a visible tab.
    const sync = () => {
      const run = visible && !document.hidden;
      if (run && !frame) frame = requestAnimationFrame(loop);
      if (!run) {
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
      }
    };

    const xOf = (e: PointerEvent) => e.clientX - canvas.getBoundingClientRect().left;
    const release = () => {
      keyDir = 0;
      shovel.down = false;
      letGo();
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      // Pick the shovel up and set it down here, without clearing the snow on the way.
      shovel.x = shovel.target = clamp(xOf(e), BLADE / 2, width - BLADE / 2);
      shovel.back = 0;
      shovel.down = true;
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (shovel.down) shovel.target = xOf(e);
      else if (e.pointerType === 'mouse') shovel.x = shovel.target = clamp(xOf(e), BLADE / 2, width - BLADE / 2);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      keyDir = e.key === 'ArrowLeft' ? -1 : 1;
      shovel.down = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      shovel.target = shovel.x;
      release();
    };

    resize();
    draw();
    sync();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    viewObserver.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('blur', release);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', release);
      canvas.removeEventListener('pointercancel', release);
      canvas.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('blur', release);
    };
  }, []);

  return (
    <Section aria-labelledby="snow-yard-title">
      <Title id="snow-yard-title">Shovel the snow</Title>
      <Hint id="snow-yard-hint">
        Drag to push the shovel, or use ← →. Push two snowballs together to build a snowman.
      </Hint>
      <Yard>
        <Canvas
          ref={canvasRef}
          tabIndex={0}
          role="application"
          aria-label="Snowy yard with a shovel"
          aria-describedby="snow-yard-hint"
        />
        <Generator />
      </Yard>
      <Count role="status">{built > 0 && `Snowmen built: ${built} ⛄`}</Count>
    </Section>
  );
};

const Section = styled.section`
  margin-top: 60px;
`;

const Title = styled.h3`
  font-size: 18px;
  font-weight: 600;
  color: var(--heading);
`;

const Hint = styled.p`
  font-size: 14px;
  color: var(--text);
`;

const Yard = styled.div`
  position: relative;
  margin-top: 16px;
`;

const Canvas = styled.canvas`
  display: block;
  width: 100%;
  height: ${HEIGHT}px;
  border-radius: 0 0 12px 12px;
  cursor: grab;
  touch-action: pan-y; /* sideways drags shovel, up and down still scrolls the page */

  &:active {
    cursor: grabbing;
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 4px;
  }
`;

const Count = styled.p`
  min-height: 24px;
  margin-top: 8px;
  font: 13px/1.8 'SF Mono', monospace;
  color: var(--accent);
`;

export default SnowYard;

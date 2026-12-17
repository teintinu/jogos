import { describe, expect, test } from 'bun:test';
import { ringAngleAt } from '@jogos/shared';
import { counterMotion, ringMotion, ringPosition } from './state';

/** Ângulo reproduzido pela animação CSS no instante t (segundos). */
function cssAngle(
  motion: { animationName: string; durationSec: number; delaySec: number },
  t: number,
) {
  const cycles = (t - motion.delaySec) / motion.durationSec;
  const degrees = 360 * ((cycles % 1) + 1);
  return motion.animationName === 'ring-cw' ? degrees : -degrees;
}

describe('anéis — animação', () => {
  const rings = [
    { speedDeg: 20, direction: 1 as const, phaseDeg: 30 },
    { speedDeg: 13.5, direction: -1 as const, phaseDeg: 200 },
    { speedDeg: 31.2, direction: -1 as const, phaseDeg: 0 },
    { speedDeg: 9, direction: 1 as const, phaseDeg: 359 },
  ];

  test('a animação CSS reproduz o ângulo da fórmula em qualquer instante', () => {
    for (const r of rings) {
      const motion = ringMotion(r);
      if (!motion) throw new Error('anel parado');
      expect(motion.delaySec).toBeLessThanOrEqual(0);
      for (const t of [0, 0.5, 3, 12.34, 100]) {
        const expected = ringAngleAt({ ...r, index: 1, radius: 1, values: [] }, t * 1000);
        const got = cssAngle(motion, t);
        const diff = (((got - expected) % 360) + 360) % 360;
        expect(Math.min(diff, 360 - diff)).toBeLessThan(1e-6);
      }
    }
  });

  test('a contra-animação cancela a rotação (números sempre em pé)', () => {
    for (const r of rings) {
      const a = ringMotion(r);
      const b = counterMotion(r);
      if (!a || !b) throw new Error('anel parado');
      expect(a.durationSec).toBeCloseTo(b.durationSec, 6);
      expect(a.delaySec).toBeCloseTo(b.delaySec, 6);
      for (const t of [0, 1.7, 42]) expect(cssAngle(a, t) + cssAngle(b, t)).toBeCloseTo(0, 6);
    }
  });

  test('anel parado (número 1 no centro) não anima', () => {
    expect(ringMotion({ speedDeg: 0, direction: 1, phaseDeg: 0 })).toBeNull();
    expect(counterMotion({ speedDeg: 0, direction: 1, phaseDeg: 0 })).toBeNull();
  });

  test('posições ficam dentro do tabuleiro e o primeiro número começa no topo', () => {
    const top = ringPosition(0, 8, 0.92);
    expect(top.x).toBeCloseTo(50, 6);
    expect(top.y).toBeCloseTo(50 - 46, 6);
    for (let i = 0; i < 15; i++) {
      const p = ringPosition(i, 15, 0.92);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(100);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(100);
    }
  });
});

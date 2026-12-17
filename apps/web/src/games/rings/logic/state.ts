import type { RingSpec } from '@jogos/shared';
import { ringBaseAngle } from '@jogos/shared';
import type { CSSProperties } from 'react';

export type RingAnimationName = 'ring-cw' | 'ring-ccw';

export interface RingMotion {
  animationName: RingAnimationName;
  durationSec: number;
  /** Sempre negativo (ou zero): a fase inicial entra como atraso negativo. */
  delaySec: number;
}

type MotionRing = Pick<RingSpec, 'speedDeg' | 'direction' | 'phaseDeg'>;

/**
 * Animação CSS que reproduz `phase + direction * speed * t` a partir de t=0.
 * Duração = uma volta completa; a fase vira atraso negativo (equivalente a começar antes).
 */
export function ringMotion(ring: MotionRing): RingMotion | null {
  const speed = Math.abs(ring.speedDeg);
  if (speed === 0) return null;
  const durationSec = 360 / speed;
  const raw = (-ring.direction * ring.phaseDeg) / speed;
  const delaySec = (((raw % durationSec) + durationSec) % durationSec) - durationSec;
  return {
    animationName: ring.direction > 0 ? 'ring-cw' : 'ring-ccw',
    durationSec,
    delaySec,
  };
}

/** Animação oposta, com o mesmo atraso: mantém o número sempre em pé. */
export function counterMotion(ring: MotionRing): RingMotion | null {
  const motion = ringMotion(ring);
  if (!motion) return null;
  return {
    ...motion,
    animationName: motion.animationName === 'ring-cw' ? 'ring-ccw' : 'ring-cw',
  };
}

/** Posição percentual (0–100) do número `index` do anel no tabuleiro quadrado. */
export function ringPosition(
  index: number,
  count: number,
  radius: number,
): { x: number; y: number } {
  const angle = (ringBaseAngle(index, count) * Math.PI) / 180;
  return {
    x: 50 + 50 * radius * Math.cos(angle),
    y: 50 + 50 * radius * Math.sin(angle),
  };
}

/** Estilo inline da animação (ou undefined quando o anel está parado). */
export function motionStyle(motion: RingMotion | null): CSSProperties | undefined {
  if (!motion) return undefined;
  return {
    animationName: motion.animationName,
    animationDuration: `${motion.durationSec}s`,
    animationDelay: `${motion.delaySec}s`,
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  };
}

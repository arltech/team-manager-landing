// Cabeca e topete do mascote (docs/mascote-assistente-SPEC.md, secao 13). Funcoes puras.
// Graus; rotacao horaria positiva; x para a direita, y para baixo.
import { NEUTRO, onda, type Olhar } from "./olhar";

const RAD = Math.PI / 180;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export interface TransformDaCabeca { tx: number; ty: number; rot: number; escalaY: number }

/** Transform do grupo cabeca a partir do olhar final. `raio` em px, `t` em s (respiracao de 0,5%). */
export function transformDaCabeca(olhar: Olhar, raio: number, t = 0): TransformDaCabeca {
  const dYaw = olhar.yaw - NEUTRO.yaw;
  const dPitch = olhar.pitch - NEUTRO.pitch;
  return {
    tx: Math.sin(dYaw * RAD) * raio * 0.1,
    ty: 0 - Math.sin(dPitch * RAD) * raio * 0.07,
    rot: olhar.roll * 0.8 + dYaw * 0.12,
    escalaY: 1 + Math.sin((2 * Math.PI * t) / 3.4) * 0.005,
  };
}

export const MOLA = { k: 100, c: 7, g: 1, limite: 6, passoMax: 1 / 120, impulsoDoToque: 70 };

export interface Mola { theta: number; omega: number }
export const MOLA_PARADA: Mola = { theta: 0, omega: 0 };

/** Balanco ocioso: para onde o topete tende quando a cabeca esta quieta. */
export function alvoOcioso(t: number): number {
  return onda(t, 4.1, 0.9) * 2.5;
}

/** Um passo da mola amortecida (Euler semi-implicito, subpassos de no maximo 1/120 s). */
export function passoDaMola(m: Mola, aCabeca: number, alvo: number, dt: number): Mola {
  if (dt <= 0) return m;
  const n = Math.ceil(dt / MOLA.passoMax);
  const h = dt / n;
  let { theta, omega } = m;
  for (let i = 0; i < n; i++) {
    omega += (-MOLA.k * (theta - alvo) - MOLA.c * omega - MOLA.g * aCabeca) * h;
    theta += omega * h;
    if (theta > MOLA.limite) { theta = MOLA.limite; if (omega > 0) omega = 0; }
    if (theta < -MOLA.limite) { theta = -MOLA.limite; if (omega < 0) omega = 0; }
  }
  return { theta, omega };
}

/** Balancadinho contente no inicio do toque. */
export function comImpulso(m: Mola): Mola {
  return { theta: m.theta, omega: m.omega + MOLA.impulsoDoToque };
}

/**
 * Aceleracao da cabeca (graus/s2) por diferenca finita da rotacao e do deslocamento
 * horizontal. Cabeca acelerando para a direita (ou girando horario) vira `a > 0`,
 * que empurra o topete para tras (theta negativo).
 */
export function criarAceleracao(): (rot: number, tx: number, raio: number, dt: number) => number {
  let rotAnt = 0, rotVel = 0, txAnt = 0, txVel = 0, n = 0;
  return (rot, tx, raio, dt) => {
    if (dt <= 0) return 0;
    const rv = (rot - rotAnt) / dt;
    const tv = (tx - txAnt) / dt;
    const ra = n >= 2 ? (rv - rotVel) / dt : 0;
    const ta = n >= 2 ? (tv - txVel) / dt : 0;
    rotAnt = rot; rotVel = rv; txAnt = tx; txVel = tv; n++;
    return clamp(ra + (ta / raio) * 20, -2000, 2000);
  };
}

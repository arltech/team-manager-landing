// Cabeca do mascote (docs/mascote-assistente-SPEC.md, secao 13). Funcao pura. O cabelo e cabelo.ts.
// Graus; rotacao horaria positiva; x para a direita, y para baixo.
import { NEUTRO, type Olhar } from "./olhar";

const RAD = Math.PI / 180;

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

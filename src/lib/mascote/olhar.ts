// Matematica do olhar do mascote (docs/mascote-assistente-SPEC.md). Funcoes puras:
// sem React e sem DOM. Convencao de tela: x para a direita, y para baixo, graus.
// yaw > 0 olha para a direita, pitch > 0 olha para cima, roll > 0 gira no sentido horario.

export interface Olhar { yaw: number; pitch: number; roll: number }
export interface OlhoNaTela { x: number; y: number; a: number; b: number; c: number; d: number; opacidade: number }

export const NEUTRO: Olhar = { yaw: 2.5, pitch: 1.5, roll: 0 };
/** Separacao angular entre os dois olhos na esfera, em graus. */
export const SEPARACAO = 33;

const RAD = Math.PI / 180;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function easeOutQuint(x: number): number {
  const k = 1 - clamp(x, 0, 1);
  return 1 - k * k * k * k * k;
}
export function easeInOutSine(x: number): number {
  return -(Math.cos(Math.PI * clamp(x, 0, 1)) - 1) / 2;
}

/** Onda organica: soma de tres harmonicos. Periodo em s, fase em rad. */
export function onda(t: number, periodo: number, fase: number): number {
  const r = (2 * Math.PI * t) / periodo;
  return 0.55 * Math.sin(r + fase) + 0.3 * Math.sin(2 * r + 1.7 * fase + 1.1) + 0.15 * Math.sin(3 * r + 2.3 * fase + 2.4);
}

/** Peso 0..1 da olhada para cima: a cada 13 s (a primeira aos 4 s), por 1,2 s, rampa de 0,3 s. */
export function pesoDaOlhadaParaCima(t: number): number {
  if (t < 4) return 0;
  const f = (t - 4) % 13;
  if (f >= 1.2) return 0;
  return Math.min(easeInOutSine(f / 0.3), easeInOutSine((1.2 - f) / 0.3));
}

/** Olhar parado, sem mouse: passeia sobre o neutro e, as vezes, olha para cima. */
export function passeio(t: number): Olhar {
  const w = pesoDaOlhadaParaCima(t);
  return {
    yaw: NEUTRO.yaw + onda(t, 11.3, 0.4) * 5.5 + onda(t, 3.7, 2.1) * 1.6 - 4 * w,
    pitch: NEUTRO.pitch + onda(t, 9.1, 1.3) * 4.2 + onda(t, 4.3, 0.7) * 1.3 + 10 * w,
    roll: NEUTRO.roll + onda(t, 13.7, 3.2) * 2.2,
  };
}

/**
 * Olhar para o mouse. nx, ny em -1..1 a partir do centro da esfera (ny > 0 e abaixo).
 * `alcance` encolhe o giro: personagem com boca usa menos, senao o olho desce em cima dela.
 */
export function olharDoMouse(nx: number, ny: number, alcance = 1): Olhar {
  return { yaw: NEUTRO.yaw + clamp(nx, -1, 1) * 16 * alcance, pitch: NEUTRO.pitch - clamp(ny, -1, 1) * 13 * alcance, roll: 0 };
}

function mulberry32(semente: number): () => number {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DURACAO_PISCADA = 0.18;
const HORIZONTE = 900;

/** Instantes das piscadas ate ~900 s. `dupla` marca a piscada extra (0,24 s depois da anterior). */
export function instantesDePiscada(semente: number): { t: number; dupla: boolean }[] {
  const rnd = mulberry32(semente);
  const lista: { t: number; dupla: boolean }[] = [];
  let t = 1.4;
  while (t < HORIZONTE) {
    lista.push({ t, dupla: false });
    if (rnd() < 0.18) lista.push({ t: t + 0.24, dupla: true });
    t += 1.9 + rnd() * 2.7;
  }
  return lista;
}

export const ABERTURA_MINIMA = 0.06;
/** Fracao da altura do olho para uma abertura 0..1. O olho nunca some. */
export function alturaDaAbertura(abertura: number): number {
  return ABERTURA_MINIMA + (1 - ABERTURA_MINIMA) * clamp(abertura, 0, 1);
}

/** Agenda determinista de piscadas: devolve a abertura (0..1) no tempo t, em ciclo. */
export function criarAgendaDePiscadas(semente: number): (t: number) => number {
  const lista = instantesDePiscada(semente);
  const ciclo = lista[lista.length - 1].t + 3;
  return (tempo) => {
    const t = ((tempo % ciclo) + ciclo) % ciclo;
    // ultimo instante <= t (busca binaria)
    let lo = 0;
    let hi = lista.length - 1;
    let idx = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (lista[m].t <= t) { idx = m; lo = m + 1; } else hi = m - 1;
    }
    if (idx < 0) return 1;
    const q = (t - lista[idx].t) / DURACAO_PISCADA;
    if (q >= 1) return 1;
    return q < 0.45 ? 1 - q / 0.45 : (q - 0.45) / 0.55;
  };
}

type V3 = [number, number, number];

function girar(v: V3, o: Olhar): V3 {
  const ya = o.yaw * RAD;
  const pi = o.pitch * RAD;
  const ro = o.roll * RAD;
  // yaw em torno de y
  let x = v[0] * Math.cos(ya) + v[2] * Math.sin(ya);
  let y = v[1];
  let z = -v[0] * Math.sin(ya) + v[2] * Math.cos(ya);
  // pitch em torno de x (positivo olha para cima, y do espaco 3D sobe)
  const y2 = y * Math.cos(pi) + z * Math.sin(pi);
  z = -y * Math.sin(pi) + z * Math.cos(pi);
  y = y2;
  // roll em torno de z (positivo e horario na tela)
  const x2 = x * Math.cos(ro) + y * Math.sin(ro);
  y = -x * Math.sin(ro) + y * Math.cos(ro);
  x = x2;
  return [x, y, z];
}

/** Posicao (px, relativa ao centro da esfera, y para baixo) e matriz 2D dos dois olhos. */
export function projetarOlhos(o: Olhar, raio: number, separacao: number = SEPARACAO): [OlhoNaTela, OlhoNaTela] {
  const um = (lado: number): OlhoNaTela => {
    const h = ((lado * separacao) / 2) * RAD;
    const p = girar([Math.sin(h), 0, Math.cos(h)], o);
    const u = girar([Math.cos(h), 0, -Math.sin(h)], o);
    const v = girar([0, 1, 0], o);
    return {
      x: p[0] * raio,
      y: -p[1] * raio,
      a: u[0],
      b: -u[1],
      c: -v[0],
      d: v[1],
      opacidade: p[2] <= 0.02 ? 0 : clamp(p[2] / 0.12, 0, 1),
    };
  };
  return [um(-1), um(1)];
}

/**
 * Matriz 2D final do olho: projecao M, inclinacao propria (graus, horaria na tela)
 * e abertura (piscada achata no eixo do proprio olho). Devolve a b c d (sem translacao).
 */
export function matrizDoOlho(olho: OlhoNaTela, abertura: number, inclinacao = 0): { a: number; b: number; c: number; d: number } {
  const co = Math.cos(inclinacao * RAD);
  const si = Math.sin(inclinacao * RAD);
  const s = alturaDaAbertura(abertura);
  // M · Rot · diag(1, s): colunas = imagens dos eixos x e y do olho
  return {
    a: olho.a * co + olho.c * si,
    b: olho.b * co + olho.d * si,
    c: (-olho.a * si + olho.c * co) * s,
    d: (-olho.b * si + olho.d * co) * s,
  };
}

/** Geometria dos olhos sobre a arte: centro da esfera e raio em fracao da largura, olho em fracao do raio. */
export interface Geometria { centro: { x: number; y: number }; raio: number; olho: { l: number; a: number } }

/**
 * Geometria a partir dos centros dos dois olhos na pose neutra (fracao da arte quadrada)
 * e do tamanho de cada olho (fracao da largura e da altura da arte). Resolve centro e raio
 * para que projetarOlhos(NEUTRO) caia nos centros dados.
 */
export function geometriaDosOlhos(
  esq: { x: number; y: number },
  dir: { x: number; y: number },
  olho: { w: number; h: number },
): Geometria {
  const [e, d] = projetarOlhos(NEUTRO, 1);
  const raio = (dir.x - esq.x) / (d.x - e.x);
  return {
    centro: {
      x: (esq.x - raio * e.x + dir.x - raio * d.x) / 2,
      y: (esq.y - raio * e.y + dir.y - raio * d.y) / 2,
    },
    raio,
    olho: { l: olho.w / raio, a: olho.h / raio },
  };
}

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerpOlhar = (a: Olhar, b: Olhar, k: number): Olhar => ({
  yaw: lerp(a.yaw, b.yaw, k),
  pitch: lerp(a.pitch, b.pitch, k),
  roll: lerp(a.roll, b.roll, k),
});
export const dois = (n: number) => Math.round(n * 100) / 100;

/** Valor que caminha ate um alvo com easeOutQuint; trocar o alvo parte do valor atual. */
export function suave(inicial: number, duracao: number) {
  let de = inicial;
  let alvo = inicial;
  let t0 = 0;
  let atual = inicial;
  return {
    alvo: (novo: number, agora: number) => {
      if (novo === alvo) return;
      de = atual;
      alvo = novo;
      t0 = agora;
    },
    valor: (agora: number) => {
      atual = lerp(de, alvo, easeOutQuint((agora - t0) / duracao));
      return atual;
    },
  };
}

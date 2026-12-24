// Cabelo do Timo, o mesmo do video do site: dois tufos que dobram da raiz a ponta.
// Cada tufo e uma mola presa a cabeca, empurrada pelo movimento dela e por uma brisa que
// nao para. A conta e pura (testada em cabelo.test.ts); so `criarPintor` usa o navegador.
// ponytail: copia igual no app e no site (src/lib/mascote/cabelo.ts). Mudou num, copie no outro.
//
// Medidas em unidades da arte (cabeca com 480 de largura), radianos e segundos.

interface Tufo {
  arte: string;
  raiz: [number, number];
  /** Inclinacao em repouso (0 = para cima, positivo = para a direita). */
  ang: number;
  /** Comprimento do fio, da raiz a ponta, e altura da arte. */
  fio: number;
  alt: number;
  /** Frequencia (Hz) e amortecimento da mola; `solto` = quanto o movimento da cabeca puxa. */
  freq: number;
  amort: number;
  solto: number;
  brisa: [number, number, number];
  /** Passo do ciclo em que o cabelo se arrepia sozinho, e a forca disso. */
  arrepio: [number, number];
}

const TUFOS: Tufo[] = [
  { arte: "tufo-b.webp", raiz: [226, 82], ang: 1.08576, fio: 83.65, alt: 117, freq: 1.75, amort: 0.15, solto: 0.62, brisa: [0.25, 0.13, 0.7], arrepio: [262, 6] },
  { arte: "tufo-a.webp", raiz: [188, 88], ang: 0.3423, fio: 92.36, alt: 126, freq: 2.05, amort: 0.15, solto: 0.62, brisa: [0.21, 0.11, 0], arrepio: [576, -5.5] },
];

const PASSOS = 240; // por segundo: a mola da o mesmo resultado em tela de 60 ou 120 Hz
const CICLO_DO_ARREPIO = 634; // 2,64 s
const ATRASO_DA_PONTA = 0.075; // s
const MEMORIA = Math.ceil(ATRASO_DA_PONTA * PASSOS) + 2;
const DOBRA_MAX = 0.95;
const FORCA_MAX = 120;

const limitar = (x: number, m: number) => Math.min(m, Math.max(-m, x));

function brisa([a, b, fase]: [number, number, number], t: number): number {
  return a * Math.sin(3.55 * t + fase) + b * Math.sin(8.3 * t + 1 + 2 * fase) + 0.05 * Math.sin(1.13 * t + fase * 3);
}

export interface Cabelo {
  /** Avanca `dt` segundos com a forca que a cabeca faz nele (ver criarForca). */
  passo: (dt: number, forca?: [number, number]) => void;
  /** Sacode (mouse em cima). */
  sacode: () => void;
  /** Dobra do tufo `n`, em radianos, `atraso` segundos atras (ate ATRASO_DA_PONTA). */
  dobra: (n: number, atraso?: number) => number;
}

export function criarCabelo(): Cabelo {
  const tufos = TUFOS.map((f) => ({ f, a: brisa(f.brisa, 0), v: 0, antes: new Float64Array(MEMORIA) }));
  let passos = 0;
  let sobra = 0;
  const um = (fx: number, fy: number) => {
    passos += 1;
    const t = passos / PASSOS;
    const h = 1 / PASSOS;
    for (const c of tufos) {
      const w = 2 * Math.PI * c.f.freq;
      const puxao = c.f.solto * (fx * Math.cos(c.f.ang) + fy * Math.sin(c.f.ang));
      c.v += h * (-w * w * (c.a - brisa(c.f.brisa, t)) - 2 * c.f.amort * w * c.v - puxao);
      if (passos % CICLO_DO_ARREPIO === c.f.arrepio[0]) c.v += c.f.arrepio[1];
      c.a += h * c.v;
      if (Math.abs(c.a) > 1.5) { c.a = limitar(c.a, 1.5); c.v *= 0.5; }
      c.antes[passos % MEMORIA] = DOBRA_MAX * Math.tanh(c.a / DOBRA_MAX);
    }
  };
  for (let i = 0; i < 6 * PASSOS; i++) um(0, 0); // ja comeca no balanco, sem arrancada
  return {
    passo(dt, [fx, fy] = [0, 0]) {
      sobra += Math.max(0, dt);
      for (; sobra >= 1 / PASSOS; sobra -= 1 / PASSOS) um(fx, fy);
    },
    sacode() {
      for (const c of tufos) c.v += c.f.arrepio[1] * 1.3;
    },
    dobra(n, atraso = 0) {
      const p = Math.min(atraso, ATRASO_DA_PONTA) * PASSOS;
      const i = Math.floor(p);
      const le = (k: number) => tufos[n].antes[(((passos - k) % MEMORIA) + MEMORIA) % MEMORIA];
      return le(i) * (1 - (p - i)) + le(i + 1) * (p - i);
    },
  };
}

/**
 * Aceleracao da cabeca na tela, na escala dela (px / raio). Serve para tudo que move o
 * Timo sem avisar ninguem: virar, pular, ser arrastado, a pagina rolar.
 */
export function criarForca(): (x: number, y: number, raio: number, dt: number) => [number, number] {
  let ax = 0, ay = 0, vx = 0, vy = 0, n = 0;
  return (x, y, raio, dt) => {
    if (dt <= 0 || raio <= 0) return [0, 0];
    const fio = 0.37 * raio;
    const k = 1 - Math.exp(-dt / 0.03); // o ponteiro anda aos trancos: sem filtro o cabelo treme
    const nx = n === 0 ? 0 : vx + ((x - ax) / dt / fio - vx) * k;
    const ny = n === 0 ? 0 : vy + ((y - ay) / dt / fio - vy) * k;
    const forca: [number, number] = n < 2 ? [0, 0] : [limitar((nx - vx) / dt, FORCA_MAX), limitar((ny - vy) / dt, FORCA_MAX)];
    ax = x; ay = y; vx = nx; vy = ny; n += 1;
    return forca;
  };
}

// ── Desenho ──────────────────────────────────────────────────────────────────

/** Pedaco da arte que o cabelo ocupa. Passa 40 acima da cabeca. */
const AREA = { x: 70, y: -40, l: 290, a: 210 };
const CABECA = { l: 480, a: 483 };
/** Posicao do <canvas> (e da imagem parada) dentro do bloco da cabeca. */
export const CAIXA_DO_CABELO = {
  left: `${(AREA.x / CABECA.l) * 100}%`,
  top: `${(AREA.y / CABECA.a) * 100}%`,
  width: `${(AREA.l / CABECA.l) * 100}%`,
  height: `${(AREA.a / CABECA.a) * 100}%`,
} as const;

const BORRAO = 8; // a sombra nasce de uma copia 8x menor: borra igual em todo navegador (o Safari nao tem ctx.filter)
const COR_DA_SOMBRA = "#020920";

function imagem(src: string): Promise<HTMLImageElement> {
  const m = new Image();
  m.src = src;
  return m.decode().then(() => m);
}

function folha(l: number, a: number): CanvasRenderingContext2D {
  const c = document.createElement("canvas");
  c.width = Math.ceil(l);
  c.height = Math.ceil(a);
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  return g;
}

/**
 * Prepara a tela. `pasta` tem tufo-a.webp e tufo-b.webp; `cabeca` e a arte da cabeca lisa,
 * que recorta a sombra. Devolve a funcao que pinta um quadro para uma cabeca de `largura` px.
 */
export async function criarPintor(
  tela: HTMLCanvasElement,
  pasta: string,
  cabeca: string,
): Promise<(cabelo: Cabelo, largura: number) => void> {
  const [recorte, ...artes] = await Promise.all([imagem(cabeca), ...TUFOS.map((f) => imagem(`${pasta}/${f.arte}`))]);
  const g = tela.getContext("2d")!;
  const { x: X, y: Y, l: L, a: A } = AREA;
  let z = 0; // pontos por unidade nas folhas de trabalho
  let fatia = 2; // unidades da arte por fatia da dobra
  let prontas: HTMLCanvasElement[] = []; // artes ja no tamanho da folha
  let soltos: CanvasRenderingContext2D[] = [];
  let junto: CanvasRenderingContext2D;
  const mini = folha(L / BORRAO, A / BORRAO);
  let testa: HTMLCanvasElement; // onde a sombra pode cair: dentro da silhueta e longe da raiz (o cabelo nasce da cabeca)
  const recortar = (l: number, a: number) => {
    const c = folha(l, a);
    c.scale(l / L, a / A);
    c.drawImage(recorte, -X, -Y, CABECA.l, CABECA.a);
    const raiz = c.createRadialGradient(190 - X, 112 - Y, 5, 190 - X, 112 - Y, 52);
    raiz.addColorStop(0, "#000");
    raiz.addColorStop(0.45, "rgba(0,0,0,.9)");
    raiz.addColorStop(1, "rgba(0,0,0,0)");
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = raiz;
    c.fillRect(0, 0, L, A);
    return c.canvas;
  };

  /** Dobra o tufo: fatias finas ao longo do fio, a ponta atrasada em relacao a raiz. */
  const tufo = (n: number, cabelo: Cabelo) => {
    const f = TUFOS[n];
    const c = soltos[n];
    const baixo = f.alt - f.fio - 8; // parte da arte que fica dentro da cabeca
    const a0 = f.ang + 0.2 * cabelo.dobra(n);
    let x = f.raiz[0] - X - Math.sin(a0) * baixo;
    let y = f.raiz[1] - Y + Math.cos(a0) * baixo;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    for (let d = -baixo; ; d += fatia) {
      const v = f.fio + 8 - d - fatia;
      if (v < 0) break;
      const s = Math.max(0, d / f.fio);
      const a = f.ang + cabelo.dobra(n, ATRASO_DA_PONTA * s) * (0.2 + 0.95 * Math.pow(s, 0.85));
      x += Math.sin(a) * fatia;
      y -= Math.cos(a) * fatia;
      c.setTransform(z * Math.cos(a), z * Math.sin(a), -z * Math.sin(a), z * Math.cos(a), x * z, y * z);
      const alto = Math.min(fatia * 1.75, f.alt - v); // sobra por cima da vizinha, para a dobra nao abrir fresta
      c.drawImage(prontas[n], 0, v * z, 110 * z, alto * z, -55, 0, 110, alto);
    }
  };
  /** Copia escura e borrada de `de`, pronta para virar sombra. */
  const sombra = (de: CanvasRenderingContext2D) => {
    const { width: l, height: a } = mini.canvas;
    mini.globalCompositeOperation = "copy";
    mini.drawImage(de.canvas, 0, 0, l, a);
    mini.globalCompositeOperation = "source-in";
    mini.fillStyle = COR_DA_SOMBRA;
    mini.fillRect(0, 0, l, a);
    return mini.canvas;
  };

  return (cabelo, largura) => {
    const k = (largura * Math.min(3, window.devicePixelRatio || 1)) / CABECA.l;
    const l = Math.max(1, Math.round(L * k));
    const a = Math.max(1, Math.round(A * k));
    if (tela.width !== l || tela.height !== a) {
      tela.width = l;
      tela.height = a;
      testa = recortar(l, a);
      const novo = k > 0.9 ? 2 : 1;
      if (novo !== z) {
        z = novo;
        fatia = z === 1 ? 4 : 2;
        prontas = TUFOS.map((f, n) => {
          const p = folha(110 * z, f.alt * z);
          p.drawImage(artes[n], 0, 0, 110 * z, f.alt * z);
          return p.canvas;
        });
        soltos = TUFOS.map(() => folha(L * z, A * z));
        junto = folha(L * z, A * z);
      }
    }
    TUFOS.forEach((_, n) => tufo(n, cabelo));
    // tufo de tras, com a sombra do da frente, e o da frente por cima
    const lz = L * z;
    const az = A * z;
    junto.globalAlpha = 1;
    junto.globalCompositeOperation = "copy";
    junto.drawImage(soltos[0].canvas, 0, 0);
    junto.globalCompositeOperation = "source-atop";
    junto.globalAlpha = 0.75;
    junto.drawImage(sombra(soltos[1]), 4.5 * z, 3.5 * z, lz, az);
    junto.globalCompositeOperation = "source-over";
    junto.globalAlpha = 1;
    junto.drawImage(soltos[1].canvas, 0, 0);
    // sombra na testa e o cabelo por cima
    g.setTransform(l / L, 0, 0, a / A, 0, 0);
    g.imageSmoothingQuality = "high";
    g.globalCompositeOperation = "copy";
    g.globalAlpha = 0.62;
    g.drawImage(sombra(junto), 1, 6, L, A);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "destination-in";
    g.drawImage(testa, 0, 0, L, A);
    g.globalCompositeOperation = "source-over";
    g.drawImage(junto.canvas, 0, 0, L, A);
  };
}

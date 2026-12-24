"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  NEUTRO, criarAgendaDePiscadas, dois, lerp, lerpOlhar, matrizDoOlho, olharDoMouse, passeio, projetarOlhos, suave,
  type Olhar,
} from "@/lib/mascote/olhar";
import { CAIXA_DO_CABELO, criarCabelo, criarForca, criarPintor } from "@/lib/mascote/cabelo";
import { transformDaCabeca } from "@/lib/mascote/mola";

/**
 * A cabeca viva do Timo, a mesma do Dashboard do app
 * (src/components/dashboard/mascote-assistente.tsx). Olha para o mouse, pisca e o
 * cabelo balanca o tempo todo. A arte e a conta (src/lib/mascote) sao copias do app: mudou la, copie.
 *
 * Com "reduzir movimento" ele ainda segue o mouse (pedido do Lucas, 23/12/2026: e
 * resposta a pessoa, nao animacao sozinha), mas nao pisca, nao passeia e nao balanca.
 */
const CENTRO = { x: 0.5018, y: 0.6084 };
const RAIO = 0.4945; // fracao da largura
const OLHO = { l: 0.17, a: 0.316 }; // fracao do raio
const RAD = Math.PI / 180;

/** Para onde ele olha (-1 a 1, y para baixo) ou "contente", que fecha os olhinhos. */
export type Reacao = { x: number; y: number } | "contente";

/** A cada troca de `sinal` ele faz a `reacao` por um instante e volta para o mouse. */
export function CabecaDoTimo({ sinal = 0, reacao }: { sinal?: number; reacao?: Reacao }) {
  const contenteAte = useRef(0);
  const espiada = useRef({ x: 0, y: 0, ate: 0 });
  useEffect(() => {
    if (sinal === 0 || !reacao) return;
    if (reacao === "contente") contenteAte.current = performance.now() + 900;
    else espiada.current = { ...reacao, ate: performance.now() + 1500 };
  }, [sinal, reacao]);
  const cabeca = useRef<HTMLSpanElement>(null);
  const cabelo = useRef<HTMLCanvasElement>(null);
  const cabeloParado = useRef<HTMLImageElement>(null);
  const barriga = useRef<HTMLImageElement>(null);
  const olhos = useRef<(HTMLSpanElement | null)[]>([null, null]);

  useEffect(() => {
    const el = cabeca.current;
    const a = el?.parentElement; // o bloco que segura a cabeca: nao se mexe e recebe o mouse
    if (!a || !el) return;
    let naTela = true;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const agenda = criarAgendaDePiscadas(20261207);
    const fios = criarCabelo();
    const forca = criarForca();
    let pintar: Awaited<ReturnType<typeof criarPintor>> | null = null;
    let saiuDaPagina = false;
    const toque = suave(0, 0.45);
    let mouse: { x: number; y: number } | null = null;
    let tocando = false;
    let olhar: Olhar = NEUTRO;
    let quadro = 0;
    let anterior: number | null = null;
    let t = 0;

    const passo = (agora: number) => {
      quadro = requestAnimationFrame(passo);
      const dt = anterior === null ? 0 : Math.min(0.064, (agora - anterior) / 1000);
      anterior = agora;
      t += dt;
      const largura = el.offsetWidth;
      if (!largura || !naTela) return;
      const r = largura * RAIO;

      let alvo = calmo ? NEUTRO : passeio(t);
      if (agora < espiada.current.ate) {
        alvo = olharDoMouse(espiada.current.x, espiada.current.y, 1.5);
      } else if (mouse) {
        // mede o link, que nao se mexe; a cabeca se desloca com o proprio olhar
        const c = a.getBoundingClientRect();
        alvo = olharDoMouse(
          (mouse.x - (c.left + c.width * CENTRO.x)) / (window.innerWidth / 2),
          (mouse.y - (c.top + c.height * CENTRO.y)) / (window.innerHeight / 2),
        );
      }
      olhar = lerpOlhar(olhar, alvo, 1 - Math.exp(-dt / 0.08));

      const contente = tocando || agora < contenteAte.current;
      toque.alvo(contente ? 1 : 0, t);
      const feliz = toque.valor(t);
      const abertura = lerp(calmo || contente ? 1 : agenda(t), 0.35, feliz);
      projetarOlhos(olhar, r).forEach((p, i) => {
        const o = olhos.current[i];
        if (!o) return;
        // ponta de dentro para cima, sorrindo; no sentido contrario ele fica com cara de bravo
        const m = matrizDoOlho(p, abertura, (i === 0 ? -14 : 14) * feliz);
        o.style.width = `${dois(r * OLHO.l)}px`;
        o.style.height = `${dois(r * OLHO.a)}px`;
        o.style.transform = `translate(-50%, -50%) matrix(${dois(m.a)}, ${dois(m.b)}, ${dois(m.c)}, ${dois(m.d)}, ${dois(p.x)}, ${dois(p.y)})`;
        o.style.opacity = String(dois(p.opacidade));
      });

      const c = transformDaCabeca(olhar, r, calmo ? 0 : t);
      el.style.transform = `translate(${dois(c.tx)}px, ${dois(c.ty)}px) rotate(${dois(c.rot)}deg) scaleY(${Math.round(c.escalaY * 10000) / 10000})`;
      if (pintar) {
        // sente a cabeca virar e tudo que move o Timo na tela (o pulo, a pagina rolando)
        const casa = a.getBoundingClientRect();
        const daRaiz = Math.sin(c.rot * RAD) * r * 1.7; // a cabeca gira pela base
        fios.passo(dt, forca(casa.left + c.tx + daRaiz, casa.top + c.ty, r, dt));
        pintar(fios, largura);
      }
      if (barriga.current) {
        const dPitch = Math.sin((olhar.pitch - NEUTRO.pitch) * RAD);
        const x = Math.sin((olhar.yaw - NEUTRO.yaw) * RAD) * r * 0.6;
        // subida limitada: a logo inteira pareceria uma boca
        const y = Math.max(-r * 0.06, -dPitch * r * 1.1);
        const sy = Math.min(0.82, Math.max(0.42, 0.7 + dPitch * 1.4));
        barriga.current.style.transform = `translate(${dois(x)}px, ${dois(y)}px) scaleY(${dois(sy)})`;
      }
    };

    const mover = (e: PointerEvent) => {
      if (e.pointerType !== "touch") mouse = { x: e.clientX, y: e.clientY };
    };
    const saiu = () => { mouse = null; };
    const toca = () => { tocando = true; fios.sacode(); };
    const solta = () => { tocando = false; };
    const visivel = new IntersectionObserver((e) => { naTela = e[e.length - 1].isIntersecting; });
    visivel.observe(a);

    // ate as artes chegarem (ou com "reduzir movimento") fica a imagem parada do mesmo cabelo
    if (!calmo && cabelo.current) {
      criarPintor(cabelo.current, "/timo", "/timo/cabeca-lisa-288.webp")
        .then((p) => {
          if (saiuDaPagina) return;
          pintar = p;
          p(fios, el.offsetWidth || 96);
          if (cabeloParado.current) cabeloParado.current.style.visibility = "hidden";
        })
        .catch(() => {});
    }

    window.addEventListener("pointermove", mover, { passive: true });
    document.documentElement.addEventListener("pointerleave", saiu);
    a.addEventListener("pointerenter", toca);
    a.addEventListener("pointerleave", solta);
    quadro = requestAnimationFrame(passo);
    return () => {
      saiuDaPagina = true;
      cancelAnimationFrame(quadro);
      visivel.disconnect();
      window.removeEventListener("pointermove", mover);
      document.documentElement.removeEventListener("pointerleave", saiu);
      a.removeEventListener("pointerenter", toca);
      a.removeEventListener("pointerleave", solta);
    };
  }, []);

  return (
    <span ref={cabeca} className="tm-timo-cabeca" aria-hidden="true">
      <Image src="/timo/cabeca-lisa-288.webp" alt="" width={288} height={291} unoptimized draggable={false} />
      <span className="tm-timo-mascara">
        <Image ref={barriga} src="/timo/barriga-480.webp" alt="" width={480} height={485} unoptimized draggable={false} />
      </span>
      {[0, 1].map((i) => (
        <span key={i} ref={(n) => { olhos.current[i] = n; }} className="tm-timo-olho" />
      ))}
      <Image ref={cabeloParado} src="/timo/cabelo-parado.webp" alt="" width={580} height={420} unoptimized className="tm-timo-cabelo" style={CAIXA_DO_CABELO} draggable={false} />
      <canvas ref={cabelo} className="tm-timo-cabelo" style={CAIXA_DO_CABELO} />
    </span>
  );
}

/**
 * O que ele conta no canto, pela parte da pagina que esta na tela. So entra o que o
 * sistema faz de verdade (as mesmas fontes de Avisos.tsx).
 */
const FALAS: { secao: string; falas: [string, string][]; leva?: "diagnostico" | "whatsapp" }[] = [
  { secao: ".tm-dores-band", falas: [
    ["Lead parado? Eu aviso.", "Vai direto para quem está com ele."],
    ["Prazo chegando? Eu lembro.", "Antes de vencer, não depois."],
    ["Às 18h eu conto o dia.", "O que entrou, o que fechou e o que travou."],
  ] },
  { secao: "#ciclo", falas: [
    ["Entrou lead? Eu aviso na hora.", "Quem recebeu já sabe que é com ele."],
    ["Contrato assinado? Eu comemoro.", "No grupo do time, com o nome de quem fechou."],
  ] },
  { secao: "#modulos", falas: [
    ["Tem retorno para hoje?", "Eu mostro assim que a pessoa entra."],
    ["Contrato perto do fim?", "Eu aviso antes de ele vencer."],
  ] },
  { secao: "#oraculo", falas: [["Pode me perguntar no grupo.", "Como está a unidade Centro este mês?"]] },
  { secao: "#sua-ia", falas: [["A sua IA só consulta.", "Ela não altera nem apaga nada."]] },
  { secao: "#avisos", falas: [["Essas mensagens são minhas.", "Eu mando na hora certa, para quem tem que agir."]] },
  { secao: "#conta", falas: [["Mexa nos controles.", "A conta muda com os números da sua rede."]] },
  { secao: "#precos", leva: "diagnostico", falas: [["Em dúvida no plano?", "O diagnóstico leva 2 minutos e ajuda a escolher."]] },
  { secao: "#faq", leva: "whatsapp", falas: [["Não achou a resposta?", "Chama a gente no WhatsApp."]] },
];
const PARA_O_BALAO: Reacao = { x: -0.3, y: -1 };
const DURACAO_DO_PULO = 0.95; // s

/**
 * Timo no canto. E o mesmo da cena do hero (.tm-avisando-timo): quando ele encosta no
 * menu, este aparece no lugar dele e pula ate o canto; subindo a pagina, pula de volta.
 * `p` vai de 0 (em cima do video) a 1 (canto) e a posicao do video e lida a cada
 * quadro, entao rolar ou inverter no meio do pulo nao quebra. Some no rodape.
 *
 * O pulo toca mesmo com "reduzir movimento", a pedido do Lucas (23/12/2026).
 */
export function TimoVivo({ whatsapp }: { whatsapp: string }) {
  const link = useRef<HTMLAnchorElement>(null);
  const [fala, setFala] = useState<{ n: number; titulo: string; texto: string; leva?: "diagnostico" | "whatsapp" }>({
    n: 0, titulo: FALAS[0].falas[0][0], texto: FALAS[0].falas[0][1],
  });

  useEffect(() => {
    const el = link.current;
    const poleiro = document.querySelector<HTMLElement>(".tm-avisando-timo");
    if (!el || !poleiro) return;
    let p = 0;
    let alvo = 0;
    let quadro = 0;
    let anterior: number | null = null;

    const passo = (agora: number) => {
      const dt = anterior === null ? 0 : Math.min(0.05, (agora - anterior) / 1000);
      anterior = agora;
      const v = poleiro.getBoundingClientRect();
      // folga entre ir e voltar, para nao ficar pulando na divisa
      if (v.top < 84) alvo = 1;
      else if (v.top > 104) alvo = 0;
      const largura = el.offsetWidth;
      if (!largura) { p = 0; alvo = 0; } // celular: ele fica so no hero
      p = alvo > p ? Math.min(alvo, p + dt / DURACAO_DO_PULO) : Math.max(alvo, p - dt / DURACAO_DO_PULO);

      el.toggleAttribute("data-fora", p === 0);
      el.toggleAttribute("data-pulando", p > 0 && p < 1);
      poleiro.style.visibility = p === 0 ? "" : "hidden";
      if (p === 0 || p === 1) {
        el.style.transform = "";
      } else {
        // prepara (agacha), voa em arco e assenta achatando
        const voo = Math.min(1, Math.max(0, (p - 0.12) / 0.7));
        const k = voo * voo * (3 - 2 * voo);
        const x0 = v.left + v.width / 2;
        const y0 = Math.max(-80, v.bottom); // pulou longe por um link do menu: vem de cima
        const x1 = el.offsetLeft + largura / 2;
        const y1 = el.offsetTop + el.offsetHeight;
        const dx = (x0 - x1) * (1 - k);
        const dy = (y0 - y1) * (1 - k) - Math.sin(Math.PI * voo) * 150;
        const tamanho = lerp(v.width / largura, 1, k);
        const agacha = p < 0.12 ? Math.sin((Math.PI * p) / 0.12) * 0.16 : 0;
        const assenta = p > 0.82 ? Math.sin((Math.PI * (p - 0.82)) / 0.18) * 0.18 : 0;
        const estica = Math.sin(Math.PI * voo) * 0.08 - agacha - assenta;
        el.style.transform = `translate(${dois(dx)}px, ${dois(dy)}px) rotate(${dois(Math.sin(Math.PI * voo) * 10)}deg) scale(${dois(tamanho * (1 - estica * 0.8))}, ${dois(tamanho * (1 + estica))})`;
      }
      if (p === alvo) { quadro = 0; anterior = null; } else quadro = requestAnimationFrame(passo);
    };
    const acordar = () => { if (!quadro) quadro = requestAnimationFrame(passo); };

    // falas: 5 s falando, depois uma pausa; mudou de parte da pagina, fala dela
    let secao = "";
    let vez = 0;
    let trocaEm = 0;
    let fechaEm = 0;
    const falas = setInterval(() => {
      if (p !== 1 || document.visibilityState !== "visible") {
        el.removeAttribute("data-falando");
        if (p !== 1) secao = "";
        return;
      }
      const agora = performance.now();
      const meio = window.innerHeight / 2;
      const grupo = FALAS.find((f) => {
        const r = document.querySelector(f.secao)?.getBoundingClientRect();
        return r && r.top <= meio && r.bottom >= meio;
      });
      const mudou = !!grupo && grupo.secao !== secao;
      if (!el.matches(":hover") && grupo && (mudou || agora > trocaEm)) {
        if (mudou) vez = 0;
        secao = grupo.secao;
        const [titulo, texto] = grupo.falas[vez++ % grupo.falas.length];
        setFala((a) => ({ n: a.n + 1, titulo, texto, leva: grupo.leva }));
        el.setAttribute("data-falando", "");
        fechaEm = agora + 5000;
        // sem margem sobrando ao lado do conteudo, o balao cobre texto: fala menos
        trocaEm = fechaEm + (window.innerWidth >= 1700 ? 2500 : 12000);
      } else if (agora > fechaEm) {
        el.removeAttribute("data-falando");
      }
    }, 300);

    const rodape = document.querySelector(".tm-rodape");
    const noRodape = new IntersectionObserver((e) => el.toggleAttribute("data-rodape", e[e.length - 1].isIntersecting));
    if (rodape) noRodape.observe(rodape);
    window.addEventListener("scroll", acordar, { passive: true });
    window.addEventListener("resize", acordar);
    acordar();
    return () => {
      cancelAnimationFrame(quadro);
      clearInterval(falas);
      noRodape.disconnect();
      window.removeEventListener("scroll", acordar);
      window.removeEventListener("resize", acordar);
      poleiro.style.visibility = "";
    };
  }, []);

  return (
    <a
      ref={link}
      href={fala.leva === "whatsapp" ? whatsapp : fala.leva === "diagnostico" ? "/diagnostico" : "#timo"}
      target={fala.leva === "whatsapp" ? "_blank" : undefined}
      rel={fala.leva === "whatsapp" ? "noopener noreferrer" : undefined}
      data-fora=""
      className="tm-timo-vivo"
      aria-label={
        fala.leva === "whatsapp" ? "Falar com o Team Manager no WhatsApp"
          : fala.leva === "diagnostico" ? "Fazer o diagnóstico gratuito"
            : "Conheça o Timo, assistente do Team Manager"
      }
    >
      <span className="tm-timo-balao" aria-hidden="true">
        <strong>{fala.titulo}</strong>
        {fala.texto}
      </span>
      <CabecaDoTimo sinal={fala.n} reacao={PARA_O_BALAO} />
    </a>
  );
}

"use client";

import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { ArrowRight, Volume2, X } from "lucide-react";
import { CabecaDoTimo, type Reacao } from "@/app/_site/TimoVivo";

/**
 * O institucional no lugar do print do hero.
 *
 * Duas fontes de proposito: o loop mudo (720p, sem audio, ~5 MB) toca sozinho
 * no hero, e o completo (1080p com som, ~47 MB, 6 min) so baixa quando a pessoa
 * pede para ouvir. O loop tem os textos na tela, entao se entende sem som; a
 * legenda da fala do completo e o .vtt em public/video (liga no player). Sem poster de proposito: abre direto no video. O loop toca mesmo
 * com prefers-reduced-motion, por decisao do Lucas (26/09): o hero parado
 * parecia quebrado no Mac com "Reduzir movimento" ligado.
 *
 * Os arquivos moram no bucket publico "site" do Supabase do Team Manager, fora
 * do repo e do deploy. Video novo sobe com nome NOVO e troca aqui (o navegador
 * guarda o arquivo por um ano; o bucket aceita ate 50 MB). O anterior continua la:
 * institucional.mp4 e institucional-loop.mp4.
 *
 * "Ouvir" abre uma janela no meio da pagina, nunca a tela inteira (pedido do Lucas,
 * 23/12/2026; quem quiser tela cheia usa o botao do player). A janela e o proprio
 * quadro do hero: sai do lugar dele, voa ate o centro e volta ao fechar.
 */
const VIDEOS = "https://mticvezbaxllzbwkeskc.supabase.co/storage/v1/object/public/site/video";
const VOO = 0.76; // s, ate a mola assentar
const PASSOS = 46;
const OLHA_O_FILME: Reacao = { x: 0.5, y: 1 };

/** Mola de 0 a 1 que parte e chega parada, com ~0,5% de sobra. */
function mola(t: number) {
  const z = 0.86;
  const w = 2 * Math.PI * 1.5;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
}

/** O caminho do quadro do hero ate a janela (ou de volta): arco para cima e leve inclinacao. */
function voo(quadro: DOMRect, janela: DOMRect, ida: boolean): Keyframe[] {
  const escala = quadro.width / janela.width;
  const dx = quadro.left + quadro.width / 2 - (janela.left + janela.width / 2);
  const dy = quadro.top + quadro.height / 2 - (janela.top + janela.height / 2);
  const inclina = Math.max(-1, Math.min(1, dx / 260)) * -1.6;
  return Array.from({ length: PASSOS + 1 }, (_, i) => {
    const m = i === PASSOS ? 1 : mola((i / PASSOS) * VOO);
    const p = ida ? m : 1 - m;
    const arco = Math.sin(Math.PI * Math.max(0, Math.min(1, p)));
    return {
      transform: `translate(${dx * (1 - p)}px, ${dy * (1 - p) - 34 * arco}px) scale(${escala + (1 - escala) * p}) rotate(${inclina * arco}deg)`,
    };
  });
}

export function VideoInstitucional({
  ref,
  aoPassarOMouse,
  aoFechar,
}: {
  ref?: Ref<{ abrir: () => void }>;
  aoPassarOMouse?: (dentro: boolean) => void;
  aoFechar?: () => void;
}) {
  const quadro = useRef<HTMLDivElement>(null);
  const loop = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const janela = useRef<HTMLDivElement>(null);
  const foto = useRef<HTMLCanvasElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const subindo = useRef<Animation | null>(null);
  const [fase, setFase] = useState<"fechado" | "voando" | "aberto" | "fechando">("fechado");
  const [carregando, setCarregando] = useState(false);
  const [timo, setTimo] = useState<{ n: number; reacao: Reacao }>({ n: 0, reacao: OLHA_O_FILME });

  /** Com "reduzir movimento" a janela so aparece e some. */
  function animar(ida: boolean, atraso = 0) {
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const quadros = calmo
      ? [{ opacity: ida ? 0 : 1 }, { opacity: ida ? 1 : 0 }]
      : voo(quadro.current!.getBoundingClientRect(), janela.current!.getBoundingClientRect(), ida);
    return janela.current!.animate(quadros, { duration: calmo ? 180 : VOO * 1000, delay: atraso, fill: "both" });
  }

  function abrir() {
    const d = dialog.current;
    if (!d || d.open) return;
    // A imagem que a pessoa clicou e a que voa: ela cobre o player ate o filme carregar.
    const l = loop.current!;
    const f = foto.current!;
    f.width = l.videoWidth;
    f.height = l.videoHeight;
    if (l.videoWidth) f.getContext("2d")?.drawImage(l, 0, 0);
    l.pause();

    d.showModal();
    setCarregando(true);
    player.current?.play().catch(() => setCarregando(false)); // no clique, senao o navegador barra o som
    // Ligar o player prende a tela por uns 70 ms: o quadro espera parado e so entao voa, sem pulo.
    const ida = animar(true, 100);
    subindo.current = ida;
    setFase("voando");
    ida.finished.then(() => {
      if (subindo.current !== ida) return;
      subindo.current = null;
      ida.cancel(); // a janela ja esta no lugar: devolve o texto e o player nitidos
      setFase("aberto");
      setTimo((t) => ({ n: t.n + 1, reacao: OLHA_O_FILME }));
    }, () => {});
  }

  async function fechar() {
    const d = dialog.current;
    if (!d?.open || fase === "fechando") return;
    player.current?.pause();
    setFase("fechando");
    let volta = subindo.current;
    subindo.current = null;
    if (volta) volta.reverse(); // fechou no meio do voo: volta pelo mesmo caminho
    else volta = animar(false, 110); // o Timo se abaixa antes
    await volta.finished.catch(() => {});
    loop.current?.play().catch(() => {});
    setFase("fechado");
    const some = janela.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" });
    await some?.finished.catch(() => {});
    if (d.open) d.close();
  }

  useImperativeHandle(ref, () => ({ abrir }));

  return (
    <figure className="tm-tela tm-video">
      <div
        ref={quadro}
        className="tm-video-quadro"
        data-saiu={fase === "fechado" ? undefined : ""}
        onPointerEnter={() => {
          if (player.current) player.current.preload = "metadata"; // vai clicar: adianta o comeco
          aoPassarOMouse?.(true);
        }}
        onPointerLeave={() => aoPassarOMouse?.(false)}
      >
        <video
          ref={loop}
          src={`${VIDEOS}/historia-do-bruno-loop.mp4`}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label="Vídeo institucional do Team Manager, sem som"
        />
        {/* O quadro inteiro e o botao: clicar em qualquer parte do loop abre com som. */}
        <button type="button" className="tm-video-play" onClick={abrir}>
          <span className="btn tm-video-pilula">
            <Volume2 size={20} aria-hidden />
            Ouvir o vídeo
          </span>
        </button>
      </div>
      <figcaption>
        A história do Bruno em 6 minutos, do lead à matrícula. Pessoas, telas e avisos
        do Timo são exemplos. A Escuta do WhatsApp é um módulo à parte.
      </figcaption>

      <dialog
        ref={dialog}
        className="tm-video-dialog"
        data-fase={fase}
        aria-label="Vídeo institucional do Team Manager"
        onCancel={(e) => { e.preventDefault(); fechar(); }}
        onClose={() => {
          // Tambem passa por aqui quando o navegador fecha sozinho (dois Esc seguidos).
          subindo.current = null;
          janela.current?.getAnimations().forEach((a) => a.cancel());
          player.current?.pause();
          loop.current?.play().catch(() => {});
          setFase("fechado");
          aoFechar?.();
        }}
      >
        <div className="tm-video-fundo" onClick={fechar} />
        <div className="tm-video-palco">
          <div className="tm-video-timo">
            {fase !== "fechado" && <CabecaDoTimo sinal={timo.n} reacao={timo.reacao} />}
          </div>
          <button type="button" className="tm-video-fechar" onClick={fechar} aria-label="Fechar o vídeo">
            <X size={22} aria-hidden />
          </button>
          <div ref={janela} className="tm-video-janela" data-carregando={carregando ? "" : undefined}>
            <video
              ref={player}
              src={`${VIDEOS}/historia-do-bruno.mp4`}
              controls
              playsInline
              preload="none"
              onPlaying={() => setCarregando(false)}
              onError={() => setCarregando(false)}
              onEnded={() => setTimo((t) => ({ n: t.n + 1, reacao: "contente" }))}
            >
              <track kind="captions" src="/video/historia-do-bruno.vtt" srcLang="pt-BR" label="Português" />
            </video>
            <canvas ref={foto} className="tm-video-foto" aria-hidden="true" />
            <span className="tm-video-carregando" role="status">{carregando ? "Carregando o vídeo" : ""}</span>
          </div>
          <div className="tm-video-rodape">
            <p><strong>A história do Bruno</strong> 6 minutos, do lead à matrícula. Pessoas e telas são exemplos.</p>
            <a href="/diagnostico" className="btn btn-primary">
              Fazer o diagnóstico da minha rede <ArrowRight size={18} aria-hidden />
            </a>
          </div>
        </div>
      </dialog>
    </figure>
  );
}

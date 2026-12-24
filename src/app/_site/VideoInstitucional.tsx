"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { Volume2, X } from "lucide-react";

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
 * "Ouvir" abre um dialog de tela inteira e pede fullscreen do navegador. Sair
 * do fullscreen (Esc) fecha o dialog junto; no iPhone, que nao faz fullscreen
 * de elemento, o dialog ja ocupa a tela e o X fecha.
 */
const VIDEOS = "https://mticvezbaxllzbwkeskc.supabase.co/storage/v1/object/public/site/video";

export function VideoInstitucional({
  ref,
  aoPassarOMouse,
  aoFechar,
}: {
  ref?: Ref<{ abrir: () => void }>;
  aoPassarOMouse?: (dentro: boolean) => void;
  aoFechar?: () => void;
}) {
  const loop = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);

  function tocarLoop() {
    loop.current?.play().catch(() => {});
  }

  function abrir() {
    dialog.current?.showModal();
    loop.current?.pause();
    player.current?.play().catch(() => {});
    dialog.current?.requestFullscreen?.().catch(() => {});
  }

  function fechar() {
    player.current?.pause();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (dialog.current?.open) dialog.current.close();
  }

  useImperativeHandle(ref, () => ({ abrir }));

  useEffect(() => {
    const saiuDoFullscreen = () => {
      if (!document.fullscreenElement && dialog.current?.open) fechar();
    };
    document.addEventListener("fullscreenchange", saiuDoFullscreen);
    return () => document.removeEventListener("fullscreenchange", saiuDoFullscreen);
  }, []);

  return (
    <figure className="tm-tela tm-video">
      <div
        className="tm-video-quadro"
        onPointerEnter={() => aoPassarOMouse?.(true)}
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
        aria-label="Vídeo institucional do Team Manager"
        onClose={() => {
          player.current?.pause();
          tocarLoop();
          aoFechar?.();
        }}
      >
        <button type="button" className="tm-video-fechar" onClick={fechar} aria-label="Fechar o vídeo">
          <X size={24} aria-hidden />
        </button>
        <video
          ref={player}
          src={`${VIDEOS}/historia-do-bruno.mp4`}
          controls
          playsInline
          preload="none"
        >
          <track kind="captions" src="/video/historia-do-bruno.vtt" srcLang="pt-BR" label="Português" />
        </video>
      </dialog>
    </figure>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import {
  BellRing, CalendarClock, ChartColumn, CirclePlay, FileCheck2, Flame, Lightbulb, UserPlus, type LucideIcon,
} from "lucide-react";
import { CabecaDoTimo, type Reacao } from "@/app/_site/TimoVivo";
import { VideoInstitucional } from "@/app/_site/VideoInstitucional";

/**
 * O Timo trabalhando em cima do video do hero: avisa, da dica e chama para assistir.
 * Ele olha para o aviso que chega, para cima quando da dica e para baixo quando fala
 * do video. Mouse no video ou video fechado tambem viram fala.
 *
 * Nomes e numeros sao de exemplo (a legenda do video diz isso), mas todo aviso existe
 * no app: lead distribuido (lib/leads/forward.ts), marco do dia
 * (lib/whatsapp/marco-do-dia.ts), retornos do dia (mascote do Dashboard),
 * leads-parados, contrato assinado e o pulso das 18h (board-pulse). Aviso novo aqui
 * so entra se o sistema mandar.
 */
interface Fala { Icone: LucideIcon; titulo: string; texto: string; reacao: Reacao; acao?: "video" | "diagnostico" }

const PARA_O_AVISO: Reacao = { x: 1, y: -0.1 };
const PARA_CIMA: Reacao = { x: 0.2, y: -1 };
const PARA_O_VIDEO: Reacao = { x: 0.7, y: 1 };

const FALAS: Fala[] = [
  { Icone: UserPlus, titulo: "Lead novo do site", texto: "Mariana acabou de chegar e já está com a Ana.", reacao: PARA_O_AVISO },
  { Icone: CirclePlay, titulo: "Quer entender melhor?", texto: "Assista ao vídeo: em 3 minutos eu mostro tudo.", reacao: PARA_O_VIDEO, acao: "video" },
  { Icone: Flame, titulo: "10 leads hoje", texto: "O time bateu o marco do dia. Bora junto!", reacao: "contente" },
  { Icone: CalendarClock, titulo: "Ana, você tem 3 retornos hoje", texto: "O primeiro é o Rafael. Quer abrir o CRM?", reacao: PARA_O_AVISO },
  { Icone: Lightbulb, titulo: "Dica do Timo", texto: "Comece o dia por quem espera resposta há mais tempo.", reacao: PARA_CIMA },
  { Icone: BellRing, titulo: "Lead parado há 5 dias", texto: "O Diego ainda não respondeu a Camila.", reacao: PARA_O_AVISO },
  { Icone: CirclePlay, titulo: "O sistema está aqui embaixo", texto: "Clique e assista com som.", reacao: PARA_O_VIDEO, acao: "video" },
  { Icone: FileCheck2, titulo: "Contrato assinado", texto: "Fechado pela Ana, na unidade Centro.", reacao: "contente" },
  { Icone: ChartColumn, titulo: "Resumo das 18h", texto: "10 leads, 2 vendas e 4 retornos em aberto.", reacao: PARA_O_AVISO },
];
const MOUSE_NO_VIDEO: Fala = {
  Icone: CirclePlay, titulo: "Isso, clica aí!", texto: "São 3 minutos, do lead ao dinheiro no caixa.", reacao: PARA_O_VIDEO, acao: "video",
};
const VIDEO_VISTO: Fala = {
  Icone: Lightbulb, titulo: "E na sua rede, como está?", texto: "Faça o diagnóstico: leva 2 minutos.", reacao: "contente", acao: "diagnostico",
};

export function CenaDoHero() {
  const [fila, setFila] = useState<{ k: number; fala: Fala }[]>([{ k: 0, fala: FALAS[0] }]);
  const video = useRef<{ abrir: () => void }>(null);
  const proxima = useRef(1);
  const parado = useRef(false); // com o mouse em cima ou o video aberto, a fila espera
  const viu = useRef(false);
  const { k, fala: atual } = fila[fila.length - 1];

  const falar = (fala: Fala) => setFila((f) => [...f.slice(-1), { k: f[f.length - 1].k + 1, fala }]);

  useEffect(() => {
    const t = setInterval(() => {
      if (parado.current || document.visibilityState !== "visible") return;
      const fala = FALAS[proxima.current++ % FALAS.length];
      setFila((f) => [...f.slice(-1), { k: f[f.length - 1].k + 1, fala }]);
    }, atual.acao ? 5200 : 3600);
    return () => clearInterval(t);
  }, [k, atual]);

  function assistir() {
    parado.current = true;
    video.current?.abrir();
  }

  return (
    <div className="tm-hero-cena" data-chama={atual.acao === "video" ? "" : undefined}>
      <div
        className="tm-avisando"
        onPointerEnter={() => { parado.current = true; }}
        onPointerLeave={() => { parado.current = false; }}
      >
        <p className="sr-only">
          Exemplos do que o Timo, assistente do Team Manager, avisa ao time:{" "}
          {FALAS.filter((f) => !f.acao).map((f) => f.titulo).join(", ")}.
        </p>
        <a href="#timo" className="tm-avisando-timo" aria-label="Conheça o Timo">
          <CabecaDoTimo sinal={k} reacao={atual.reacao} />
        </a>
        {/* Fora do leitor de tela e do teclado: o video e o diagnostico tem botao proprio no hero. */}
        <div className="tm-avisando-fila" aria-hidden="true">
          {fila.map(({ k: chave, fala }) => {
            const classe = `tm-aviso${chave !== k ? " tm-aviso-antigo" : fala.acao ? " tm-aviso-chama" : ""}`;
            const miolo = (
              <>
                <fala.Icone size={20} strokeWidth={2} />
                <span><strong>{fala.titulo}</strong>{fala.texto}</span>
              </>
            );
            if (fala.acao === "video") {
              return <button key={chave} type="button" tabIndex={-1} className={classe} onClick={assistir}>{miolo}</button>;
            }
            if (fala.acao === "diagnostico") {
              return <a key={chave} href="/diagnostico" tabIndex={-1} className={classe}>{miolo}</a>;
            }
            return <div key={chave} className={classe}>{miolo}</div>;
          })}
        </div>
      </div>
      <VideoInstitucional
        ref={video}
        aoPassarOMouse={(dentro) => {
          parado.current = dentro;
          if (dentro && !viu.current && atual.acao !== "video") falar(MOUSE_NO_VIDEO);
        }}
        aoFechar={() => {
          viu.current = true;
          parado.current = false;
          falar(VIDEO_VISTO);
        }}
      />
    </div>
  );
}

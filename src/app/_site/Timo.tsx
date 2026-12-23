import Image from "next/image";

/**
 * O Timo e a voz do sistema nos grupos de WhatsApp (src/lib/whatsapp/assinatura.ts
 * no app): as mensagens automaticas saem assinadas por ele.
 */
export function Timo() {
  return (
    <div className="tm-timo" id="timo">
      <Image
        src="/timo/timo-acenando.webp"
        alt="Timo, o mascote azul de pelúcia do Team Manager, acenando"
        width={800}
        height={800}
        className="tm-timo-img"
      />
      <div className="tm-timo-texto">
        <span className="rotulo">Quem manda essas mensagens</span>
        <h3>Prazer, Timo</h3>
        <p>
          O Timo é o assistente do Team Manager. Ele abre o dia do time, comemora
          cada contrato no grupo e responde a diretoria em português, a partir do
          retrato da rede daquele momento. Quando não tem o dado, ele diz que não tem.
        </p>
        <div className="tm-zap-conversa" role="img" aria-label="Exemplo de conversa: a diretoria pergunta como está uma unidade e o Timo responde com matrículas, meta e leads parados.">
          <p className="tm-zap-eu">Como está a unidade Centro este mês?</p>
          <p className="tm-zap-timo">
            <strong>Unidade Centro</strong>
            <br />18 matrículas, meta de 25
            <br />7 leads parados há mais de 5 dias
            <em>Timo, assistente do Team Manager</em>
          </p>
        </div>
        <p className="tm-timo-nota">Conversa ilustrativa, com números de exemplo.</p>
      </div>
    </div>
  );
}

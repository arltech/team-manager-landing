import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Guarda o diagnostico no banco do Team Manager (tabela site_diagnosticos).
 *
 * O site NAO tem a chave de servico do banco, que abriria os dados dos clientes.
 * Ele so consegue chamar site_diagnostico_salvar, que grava e nunca le, com a chave
 * publica mais um segredo proprio (no banco fica so o sha256 dele). SQL no repo
 * team-manager, supabase/migrations/*_site_diagnosticos.sql.
 *
 * Mesmo id = mesma linha: as respostas entram primeiro e o contato completa depois.
 * Devolve false em vez de quebrar: banco fora nao pode travar o diagnostico.
 */
export async function salvarDiagnostico(
  id: string,
  dados: {
    diagnostico: string;
    respostas?: Record<string, string>;
    utm?: { source?: string; medium?: string; campaign?: string };
    nome?: string;
    whatsapp?: string;
    rede?: string;
  }
): Promise<boolean> {
  const { SITE_DB_URL: url, SITE_DB_KEY: chave, SITE_DB_SEGREDO: segredo } = process.env;
  if (!url || !chave || !segredo) {
    console.warn("[diagnostico-banco] SITE_DB_* ausente: diagnóstico não foi guardado");
    return false;
  }
  const { error } = await createClient(url, chave, { auth: { persistSession: false } })
    .rpc("site_diagnostico_salvar", { p_segredo: segredo, p_id: id, p_dados: dados })
    .abortSignal(AbortSignal.timeout(5000));
  if (error) console.error("[diagnostico-banco] não guardou:", error.code, error.message);
  return !error;
}

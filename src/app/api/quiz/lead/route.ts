import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { salvarDiagnostico } from "@/lib/diagnostico-banco";
import { DIAGNOSTICS, DIAGNOSTIC_COPY, type Diagnostic } from "@/lib/quiz-types";
import { notifyLeadWebhook } from "@/lib/lead-webhook";
import { sendLeadCapi } from "@/lib/meta-capi";
import { checkWhatsappExists } from "@/lib/waha-check";

export const runtime = "nodejs";

const leadSchema = z.object({
  quizResponseId: z.string().uuid().optional(),
  whatsapp: z
    .string()
    .min(10)
    .max(20)
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length >= 10 && v.length <= 13, {
      message: "WhatsApp inválido",
    }),
  name: z.string().min(2).max(120),
  networkName: z.string().min(2).max(120).optional(),
  diagnostic: z.enum(DIAGNOSTICS as [string, ...string[]]),
  eventId: z.string().max(100).optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { quizResponseId, whatsapp, name, networkName, diagnostic, eventId } =
    parsed.data;

  const hasWhatsapp = await checkWhatsappExists(whatsapp);
  if (hasWhatsapp === false) {
    return NextResponse.json(
      { error: "Esse número não está no WhatsApp. Confira o DDD e tenta de novo." },
      { status: 422 }
    );
  }

  const diagnosticBadge =
    DIAGNOSTIC_COPY[diagnostic as Diagnostic]?.badge ?? diagnostic;

  // Dois caminhos para o contato, ao mesmo tempo: banco e aviso no WhatsApp.
  const [guardado, avisado] = await Promise.all([
    salvarDiagnostico(quizResponseId ?? randomUUID(), {
      diagnostico: diagnostic,
      nome: name,
      whatsapp,
      rede: networkName,
    }),
    notifyLeadWebhook({ name, whatsapp, networkName, diagnostic, diagnosticBadge }),
  ]);

  // Os dois falharam: dizer "liberado" aqui perderia o contato sem ninguem saber.
  if (!guardado && !avisado) {
    return NextResponse.json(
      { error: "Não conseguimos registrar seu contato agora. Tenta de novo em um minuto." },
      { status: 503 }
    );
  }

  if (eventId) {
    await sendLeadCapi({
      eventId,
      whatsapp,
      name,
      eventSourceUrl: request.headers.get("referer") ?? undefined,
      clientIp: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
      fbp: request.cookies.get("_fbp")?.value,
      fbc: request.cookies.get("_fbc")?.value,
    });
  }

  return NextResponse.json({ ok: true, ephemeral: !guardado });
}

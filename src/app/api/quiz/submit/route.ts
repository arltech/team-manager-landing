import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "crypto";
import { salvarDiagnostico } from "@/lib/diagnostico-banco";
import {
  Q1_OPTIONS,
  Q2_OPTIONS,
  Q3_OPTIONS,
  Q4_OPTIONS,
  Q5_OPTIONS,
  computeDiagnosticDetailed,
  DIAGNOSTIC_COPY,
} from "@/lib/quiz-types";

const submitSchema = z.object({
  answers: z.object({
    q1: z.enum(Q1_OPTIONS),
    q2: z.enum(Q2_OPTIONS),
    q3: z.enum(Q3_OPTIONS),
    q4: z.enum(Q4_OPTIONS),
    q5: z.enum(Q5_OPTIONS),
  }),
  utm: z
    .object({
      source: z.string().max(100).optional(),
      medium: z.string().max(100).optional(),
      campaign: z.string().max(100).optional(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { answers, utm } = parsed.data;
  const { diagnostic, evidence } = computeDiagnosticDetailed(answers);
  const id = randomUUID();
  // Banco fora nao quebra o funil: o resultado e calculado aqui, nao depende dele.
  const guardado = await salvarDiagnostico(id, { diagnostico: diagnostic, respostas: answers, utm });

  return NextResponse.json({
    id,
    diagnostic,
    copy: DIAGNOSTIC_COPY[diagnostic],
    evidence,
    ephemeral: !guardado,
  });
}

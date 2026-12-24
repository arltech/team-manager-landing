# Team Manager — Landing Pública

Site de vendas + quiz-diagnóstico do produto **Team Manager**.

Projeto independente do app SaaS (que vive em `minds-team-manager`).

---

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind 4 (PostCSS)
- Supabase do Team Manager (guarda o diagnóstico, só escrita)
- Resend (email transacional pós-quiz)
- Lucide React (ícones)
- Motion (animações leves)
- Sonner (toasts)
- Zod (validação)

---

## Setup

1. **Dependências:**
   ```bash
   npm install
   ```

2. **Variáveis de ambiente:**
   ```bash
   cp .env.example .env.local
   # editar com as keys reais
   ```

3. **Banco:** a tabela `site_diagnosticos` e a função de gravação moram no repo
   `team-manager` (`supabase/migrations/*_site_diagnosticos.sql`). Aqui não há migration.

4. **Dev:**
   ```bash
   npm run dev
   # → http://localhost:3000
   ```

---

## Rotas

| Rota | Descrição |
|---|---|
| `/` | Landing pública (hero, problema, solução, oferta, FAQ, CTA) |
| `/vendas` | Redirect → `/` (canônico SEO/ads) |
| `/diagnostico` | Quiz 5 perguntas com resultado imediato |
| `POST /api/quiz/submit` | Salva resposta + retorna diagnóstico |
| `POST /api/quiz/lead` | Guarda o contato + avisa no WhatsApp |

---

## Deploy

Vercel sugerido. Domínio próprio (a definir — `teammanager.app`?).

---

## Estrutura

```
src/
├── app/
│   ├── layout.tsx        — root layout (fontes, dark mode)
│   ├── page.tsx          — landing (importa seções de _components/)
│   ├── globals.css       — design tokens M3-light
│   ├── _components/      — sub-componentes da landing
│   ├── diagnostico/
│   │   ├── page.tsx
│   │   └── quiz-client.tsx
│   └── api/quiz/
│       ├── submit/route.ts
│       └── lead/route.ts
└── lib/
    ├── quiz-types.ts     — tipos + algoritmo + copy diagnósticos
    ├── email.ts          — helper Resend
    └── diagnostico-banco.ts — grava o diagnóstico
```

---

## TODO antes do deploy

- [ ] Setar `NEXT_PUBLIC_DEMO_CALENDLY` (link Calendly do founder)
- [ ] Verificar domínio Resend (DNS) pra usar `noreply@teammanager.app`
- [ ] Revisar copy do case Minds (slide com placeholder — aguardando aprovação Felipe)
- [x] Pricing publicado: Essencial 397 / Performance 697 / Inteligência 1.297 por mês, 20% off no anual.
      Fonte da verdade e a tabela `planos_precos` do app (/admin/cobranca); a landing e espelho manual.
- [ ] Apontar domínio próprio no Vercel
- [ ] Configurar GA4 / Meta Pixel (não incluído nesta versão)

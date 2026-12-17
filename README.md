# FocusGTD — Sistema GTD Customizável + MCP Server

Aplicação web e mobile-first inspirada no estilo Microsoft To Do, baseada na metodologia **GTD (Getting Things Done)** com suporte a customização por usuário e servidor **MCP (Model Context Protocol)** remoto para integração com **Claude Desktop**, **Gemini** e **Copilot Web**.

## Stack (FinOps R$ 0)
- **Frontend & API/MCP:** Next.js (App Router) + Tailwind CSS → **Vercel (Free)**
- **Banco & Auth:** PostgreSQL + Auth + RLS → **Supabase (Free)**
- **MCP Server:** `@modelcontextprotocol/sdk` (Streamable HTTP em `/api/mcp`)

## Funcionalidades
- **Multi-usuário com template GTD automático:** Ao criar conta, cada usuário recebe `Inbox`, `Próximas Ações`, `Projetos`, `Aguardando Resposta`, `Algum Dia / Talvez` e `Concluídas / Arquivo` + `@contextos` padrão.
- **100% customizável:** Cada usuário pode criar/excluir listas, criar `@contextos`, ajustar o nível de rigor GTD (`Simples`, `Equilibrado`, `Estrito`) e definir regras pessoais que seu agente de IA segue.
- **Diagnóstico GTD (🔴 🟡 🟢):** Analisa itens da lista para identificar ações vagas, projetos disfarçados ou dependências.
- **Conector MCP por usuário (`/api/mcp`):** Gere um token Bearer dentro do app e conecte Claude Desktop, Gemini ou Copilot Web para capturar, listar, esclarecer e revisar tarefas direto pela conversa.

## Como publicar (Passo a passo)

### 1. Configurar o Supabase (Banco + Auth)
1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. No menu **SQL Editor**, cole e execute todo o conteúdo de `supabase/schema.sql`.
3. Em **Authentication → Providers → Email**, para testes rápidos em demonstração, você pode desativar temporariamente *Confirm email* (ou manter ativo para uso em produção).
4. Em **Project Settings → API**, copie:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY`

### 2. Rodar localmente (opcional)
```bash
cp .env.example .env.local
# Preencha as 3 chaves do Supabase no .env.local
npm install
npm run dev
```

### 3. Publicar na Vercel
1. Suba este projeto para um repositório no GitHub (o `.gitignore` já protege `.env*` e `_privado/`).
2. Acesse [vercel.com](https://vercel.com), importe o repositório e adicione as 3 variáveis de ambiente do Supabase:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
3. Clique em **Deploy**.

### 4. Conectar uma IA via MCP
1. Faça login no app publicado e clique em **Conectar IA (Claude / Gemini / Copilot)** na barra lateral.
2. Gere um token MCP e copie a configuração pronta para o cliente desejado.


## Conta, perfil e e-mails de autenticação

- **Meu perfil** (`/perfil`): nome, telefone (E.164, opcional) e troca de senha (senha atual + nova + confirmação). A senha atual é revalidada e as demais sessões são encerradas.
- **Esqueci minha senha** (`/esqueci-senha` → e-mail → `/auth/confirm` → `/redefinir-senha`). A resposta é sempre neutra para não revelar quais e-mails existem.
- **Cadastro** pede nome e, opcionalmente, telefone com seletor de país (padrão BR +55).
- Rode `supabase/migration_v4_profiles.sql` no SQL Editor (tabela `profiles` com RLS e correções do Security Advisor).

### Checklist de configuração no Supabase (Authentication)
1. **URL Configuration**: Site URL = URL de produção; Redirect URLs = `https://SEU-DOMINIO/**` e `http://localhost:3000/**`.
2. **Emails → SMTP Settings**: SMTP próprio (Resend, `smtp.resend.com`, porta 465, usuário `resend`, senha = API key). Exige domínio verificado no Resend.
3. **Emails → Templates**: gere com `node supabase/email-templates/build.mjs` e cole cada `.html` (assuntos em `subjects.json`).
4. **Sign In / Providers**: ativar *Confirm email*; senha mínima 8 com letras e números.
5. **Attack Protection**: CAPTCHA = Cloudflare Turnstile (a *secret key* fica só no Supabase). O app envia o token como `captchaToken`.
6. Nunca commitar chaves: `.env*` e `_privado/` estão no `.gitignore`.

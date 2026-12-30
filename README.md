# VC Closet — Plataforma E-commerce de Moda Feminina + Painel Administrativo

Plataforma completa de e-commerce da **VC Closet**, unindo **Vitrine Editorial de Alta Conversão (`/`)**, **Painel Administrativo Lojista (`/admin`)** protegido por autenticação JWT e **Banco de Dados Relacional SQLite (`node:sqlite`)** com controle real de grade de estoque (`PP` ao `GG`).

Projetada com arquitetura *Mobile-First* **100% responsiva para Smartphones, Tablets e Desktops**.

---

## Acesso ao Painel Administrativo (`/admin`)

Não existe conta/senha padrão. O admin é criado somente a partir do ambiente:

1. Defina no `.env` (ou nas variáveis do provedor): `ADMIN_EMAIL` e `ADMIN_PASSWORD` (mínimo 12 caracteres) — com a tabela de admins vazia, o seed é automático na inicialização.
2. Para criar ou **rotacionar a senha** de um admin já existente: `npm run seed:admin` (lê as mesmas variáveis). Depois da rotação, remova `ADMIN_PASSWORD` do ambiente.
3. Se uma conta antiga com a senha demonstrativa ainda existir no banco, rotacione-a com o passo 2 (mesmo e-mail) ou apague-a no banco — trocar só o código não altera contas já criadas.

Variáveis obrigatórias para o servidor iniciar (sem valor padrão, mínimo 32 caracteres; gere com `openssl rand -hex 32`): `JWT_SECRET` e `PAYMENT_WEBHOOK_SECRET`.

---

## Funcionalidades Implementadas

### 1. Vitrine da Loja (`/`)
- **Design Responsivo Multidispositivo:**
  - **Smartphones (`320px–639px`):** Barra de navegação inferior fixa (*Bottom App Bar*), vitrine em 2 colunas, filtros deslizantes e botão fixo de ação na ficha da peça.
  - **Tablets (`640px–1023px`):** Grade em 3 colunas e modais duplos divididos.
  - **Desktop (`1024px+`):** Hero editorial assimétrico, compra rápida por tamanho (`PP–GG`) no *hover* dos cards e Lookbook interativo com *hotspots*.
- **Provador Virtual Inteligente:** Calcula e destaca o tamanho recomendado (`PP–GG`) da cliente em toda a loja.
- **Fila "Avise-me Quando Chegar":** Ao clicar em um tamanho esgotado na ficha do produto, a cliente registra seu contato direto para a fila de reposição do painel administrativo.
- **Checkout com PIX Dinâmico (QR Code EMVCo BCB) + Webhooks assinados:** cartão só é aprovado se um gateway configurado confirmar a cobrança; sem gateway, o cartão é recusado (nunca aprovado localmente) e o Pix da chave da loja fica pendente até confirmação manual do admin ou webhook assinado.
  - Gera **QR Code PIX escaneável** padrão Banco Central (`EMV® QRCPS-MPM` + checksum `CRC16-CCITT`) com cronômetro de expiração e *polling* em tempo real.
  - Suporte nativo em `server/payments.ts` para **Mercado Pago**, **Asaas**, **Stripe** e **PIX Nativo BCB**, com receptores de *Webhook* autenticados por HMAC (`POST /api/webhooks/mercadopago`, `/api/webhooks/asaas`, `/api/webhooks/stripe` e `/api/webhooks/payment`) que aprovam o pedido automaticamente no banco **Neon PostgreSQL**.

### 1.1 Área da Cliente — Meus Pedidos & Rastreamento (`/meus-pedidos`)
- **Consulta Omnichannel Sem Senha Complexa:** Busca inteligente por **E-mail**, **CPF** (`000.000.000-00`), **WhatsApp** (`(77) 99912-3456`), **Número do Pedido** (`#VC-8421`) ou **Código de Rastreio** (`BR849201735BR`) com mascaramento de privacidade LGPD.
- **Linha do Tempo Logística em 5 Etapas:** Stepper horizontal no Tablet/Desktop e linha do tempo vertical responsiva no Smartphone (`Pedido Recebido` → `Pagamento Confirmado` → `Curadoria no Atelier` → `Em Trânsito` → `Entregue`), sincronizada em tempo real com as atualizações do `/admin`.
- **Autoatendimento Pós-Venda Completo:**
  - **Cópia de Rastreio & 2ª Via de PIX/Comprovante** para impressão ou PDF.
  - **1ª Troca Grátis / Devolução Online:** Gera protocolo instantâneo (`#TR-XXXX`) + código de postagem reversa gratuita, integrado direto à aba de Pedidos do `/admin`.
  - **Comprar Novamente (1 Clique):** Reinsere as peças e tamanhos na sacola automaticamente.

### 2. Painel Administrativo Lojista (`/admin`)
- **Visão Geral & KPIs:** Receita aprovada, pedidos ativos, ticket médio, desempenho por categoria, funil logístico e reposição rápida (`+5 un.`) para tamanhos críticos.
- **Gestão de Produtos & Múltiplas Fotos em Nuvem:** Criação, edição, ativação/pausa e exclusão de peças com compressão automática **WebP HD** no navegador, suporte a múltiplos ângulos por peça (`gallery`) e upload sem disco local.
- **Mídia & Nuvem (`/admin` → aba Nuvem):** Biblioteca visual de mídia e configurador integrado de provedores Serverless (**Cloudinary**, **AWS S3 / Cloudflare R2**, **Vercel Blob** e **Neon Serverless Media Vault**).
- **Matriz de Estoque (`PP` ao `GG`) & Fila de Reposição:** Tabela editável inline no Desktop/Tablet e cards táteis no Smartphone, além de gerenciamento da lista *"Avise-me"* com disparo rápido via WhatsApp.
- **Pedidos & Expedição:** Atualização de status (`Pendente`, `Pago`, `Em Separação`, `Enviado`, `Entregue`, `Cancelado` com **estorno automático de estoque**), código de rastreamento e notificação personalizada para o WhatsApp da cliente.
- **Cupons Promocionais:** Criação, pausa e exclusão de cupons com valor mínimo e contador real de usos.

---

## Tecnologias Utilizadas

- **Frontend:** React 19, TypeScript, React Router v7, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js 22, Express 5, Autenticação JWT + `bcryptjs`
- **Banco de Dados Principal:** **Neon Serverless PostgreSQL** (`pg` Pool com suporte nativo a TLS `sslmode=verify-full` + `channel_binding=require` / `SCRAM-SHA-256-PLUS`) e *fallback* resiliente local SQLite para ambientes sem rede externa
- **Armazenamento de Fotos em Nuvem (Serverless-Ready):** Arquitetura `server/storage.ts` zero-disco (`public/uploads` eliminado) com drivers nativos para **Cloudinary**, **AWS S3 / Cloudflare R2** (Assinatura AWS Signature V4), **Vercel Blob** e **Neon Serverless Media Vault** (`/api/media/:id` com `ETag` e `Cache-Control: immutable`)

---

## Upload de Fotos em Nuvem (Cloudinary / S3 & R2 / Vercel Blob / Neon Vault)

Para funcionar perfeitamente em plataformas *serverless* com sistema de arquivos efêmero (**Vercel, Render, Railway, Fly.io**), nenhum upload grava arquivos em disco local:

1. **Zero Configuração Inicial (`Neon Serverless Media Vault`):** Sem precisar de chaves extras, as fotos enviadas pelo smartphone ou computador são convertidas automaticamente para **WebP HD** no cliente, persistidas na tabela `media_assets` do **Neon PostgreSQL** e servidas na URL pública `/api/media/<id>.webp` com cabeçalhos de cache CDN (`max-age=31536000, immutable`) e `ETag`.
2. **Provedores Externos Opcionais (Configuráveis via `.env` ou direto em `/admin` → `Mídia & Nuvem`):**
   - **Cloudinary:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (ou `CLOUDINARY_UPLOAD_PRESET`)
   - **AWS S3 / Cloudflare R2:** `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`
   - **Vercel Blob:** `BLOB_READ_WRITE_TOKEN`

---

## Configuração do Banco Neon PostgreSQL

1. Copie `.env.example` para `.env` e informe sua `DATABASE_URL` do Neon, os segredos obrigatórios e o admin inicial:
   ```env
   DATABASE_URL=postgresql://usuario:senha@host:5432/banco?sslmode=require
   JWT_SECRET=<openssl rand -hex 32>
   PAYMENT_WEBHOOK_SECRET=<openssl rand -hex 32>
   ADMIN_EMAIL=voce@exemplo.com
   ADMIN_PASSWORD=<senha forte, mínimo 12 caracteres>
   ```
2. Na inicialização (`npm run dev` ou `npm start`), o servidor conecta automaticamente ao **Neon PostgreSQL**, cria todas as tabelas (`db/neon-schema.sql`) e popula o catálogo inicial caso o banco esteja vazio.
3. Você também pode rodar a migração manualmente via CLI:
   ```bash
   npm run db:migrate
   ```
   Ou colar o arquivo [`db/neon-schema.sql`](./db/neon-schema.sql) diretamente no **Neon SQL Editor**.

---

## Como Executar Localmente

```bash
# Instalar dependências
npm install

# Iniciar servidor full-stack (API + SQLite + Vite HMR na porta 5173)
npm run dev

# Gerar build de produção e iniciar servidor otimizado
npm run build
npm start
```

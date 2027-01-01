# NEGRET'S INDOOR

Sistema profissional de mídia indoor. Painel web + player de TV.

## 1. Subir no GitHub

```bash
# dentro da pasta do projeto
git init
git add .
git commit -m "NEGRET'S INDOOR"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/negrets-indoor.git
git push -u origin main
```

Crie antes o repositório vazio em github.com/new (sem README).

## 2. Publicar na Vercel

1. Acesse vercel.com e clique em **Add New > Project**.
2. Importe o repositório `negrets-indoor`.
3. A Vercel detecta Vite sozinha (build: `npm run build`, pasta: `dist`). Não mude nada aqui.
4. Antes de clicar em **Deploy**, abra a seção **Environment Variables** e cadastre as duas variáveis abaixo (copie do arquivo `.env.example`):

| Nome | Valor |
|---|---|
| `VITE_SUPABASE_URL` | URL do seu projeto Supabase (ex.: `https://xxxx.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Chave anônima pública do Supabase |
| `VITE_PUBLIC_URL` | Domínio de produção usado nos links das TVs (padrão: `https://negrets-indoor.vercel.app`) |

5. Clique em **Deploy**. Pronto.

> A pasta `api/` é publicada automaticamente pela Vercel como funções serverless (`/api/rss` = proxy de RSS e `/api/checkframe` = verificação de sites). Nada para configurar — elas entram no mesmo deploy.

## 3. Onde colar as chaves do Supabase

1. No Supabase (supabase.com), abra seu projeto > **SQL Editor** > cole TODO o conteúdo de `sql/supabase_migration.sql` e clique em **Run** (uma vez só). Isso cria tabelas, políticas e o bucket `media`.
   > **Já tem o projeto rodando e acabou de atualizar os arquivos?** Rode esse SQL de novo (é seguro: ele só adiciona o que falta, não apaga nada). A versão 1.10 precisa dele para a TV poder girar a tela pelo próprio botão.
2. Copie a URL e a chave anônima em **Project Settings > API**:
   - `Project URL` → é a `VITE_SUPABASE_URL`
   - `anon public` → é a `VITE_SUPABASE_ANON_KEY`
3. Cole nas **Environment Variables** da Vercel (passo 2.4) e no arquivo `.env` local (se rodar na sua máquina).
4. Crie o usuário administrador: **Authentication > Users > Add user** > e-mail `onegretth@gmail.com` e uma senha. (Não existe senha no código — o login é pelo Supabase Authentication.)
5. Depois de trocar as variáveis na Vercel, faça **Deployments > Redeploy** para aplicar.

O link da TV é montado automaticamente com o **domínio de produção real do projeto** (a função `api/publicinfo.js` entrega esse domínio ao painel — funciona mesmo quando você navega num link de prévia). Se quiser fixar manualmente, defina `VITE_PUBLIC_URL` na Vercel.

**Se o link da TV abrir a tela de login da Vercel:**
1. Nomes `.vercel.app` são globais — um nome genérico como `negrets-indoor.vercel.app` pode pertencer a outra conta. Veja o domínio REAL do seu projeto em **Vercel > Settings > Domains** (o endereço em "Production").
2. Em **Settings > Deployment Protection**, deixe desligada a proteção (ou restrita a previews) — senão até o link certo pede login da Vercel.
3. Opcional: fixe o domínio em `VITE_PUBLIC_URL` (Settings > Environment Variables) e faça Redeploy.

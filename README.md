# Castelo Tarefas

App das tarefas das reuniões, agenda do dia e metas do Castelo Supermercados. Abre no navegador do celular e pode ser instalado na tela inicial, como um aplicativo (PWA).

- **Telas:** Meu dia, Agenda, Tarefas (5W2H enxuto), Reuniões, Metas e Lojas, Equipe.
- **Login:** cada pessoa entra com o próprio e-mail e uma senha. Só entra quem está cadastrado na aba Equipe com aquele e-mail (ou na lista de administradores).
- **Banco de dados:** Supabase, um só para o time inteiro, com atualização ao vivo entre os celulares.
- **IA:** a função `ia` no Supabase chama o Claude para sugerir as tarefas da reunião e montar a agenda pela fala.
- **Voz:** reconhecimento de voz do navegador (Chrome no Android). No iPhone, o microfone do teclado.

Sem o Supabase configurado, o app abre em **modo de demonstração**, com os dados só no aparelho.

## Como ligar (uma vez)

1. **Criar o projeto no Supabase** (supabase.com, plano gratuito), região São Paulo.
2. **Criar o banco:** em *SQL Editor*, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em *Run*. Depois rode, com o seu e-mail:
   ```sql
   insert into public.admins (email) values ('seu-email@exemplo.com');
   ```
3. **Login por senha sem confirmar e-mail:** em *Authentication > Sign In / Providers > Email*, desligue *Confirm email*. Assim a pessoa cria a senha e já entra. (O envio de e-mail grátis do Supabase é limitado a poucos por hora.)
4. **Endereço do app para "Esqueci a senha":** em *Authentication > URL Configuration*, coloque o endereço do app em *Site URL*.
5. **Ligar o app ao banco:** em *Settings > API*, copie o *Project URL* e a chave *anon public* para [`js/config.js`](js/config.js).
6. **Ligar a IA:**
   - crie uma chave em console.anthropic.com e defina um limite de gasto mensal;
   - em *Edge Functions > Secrets*, crie `ANTHROPIC_API_KEY` com a chave;
   - publique a função `supabase/functions/ia` (pelo painel, *Edge Functions > Deploy a new function*, colando o arquivo `index.ts` com o nome `ia`, ou com a CLI: `supabase functions deploy ia`).
   - Opcional: o secret `CLAUDE_MODEL` troca o modelo (padrão `claude-opus-5-5`).

## Publicação

O app é servido pelo GitHub Pages a partir da branch `main` (pasta raiz). Toda mudança na `main` vai para o ar em cerca de um minuto. Ao mudar arquivos do app, aumente `VERSION` em [`sw.js`](sw.js) para os celulares pegarem a versão nova.

## Instalar no celular

- **Android (Chrome):** abra o endereço do app e toque em *Instalar app* (ou ⋮ > *Adicionar à tela inicial*).
- **iPhone (Safari):** abra o endereço, toque em *Compartilhar* > *Adicionar à Tela de Início*.

## Próximas fases

1. Avisos no celular (notificações) de atrasadas e aprovações.
2. WhatsApp automático pela API oficial do WhatsApp Business.
3. Bloqueio por unidade (cada loja vê só o que é seu).

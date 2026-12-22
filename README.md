# Elite do Varejo

App das tarefas das reuniões, agenda do dia e metas do Castelo Supermercados. Abre no navegador do celular e pode ser instalado na tela inicial, como um aplicativo (PWA).

- **Telas:** Meu dia, 5W2H da semana, Agenda, Tarefas, Reuniões, Metas e Lojas, Equipe e Painel (só diretoria).
- **Rotina do líder:** todos, inclusive colaboradores. Sem o 5W2H da semana aprovado (mínimo 3 tarefas ligadas a uma meta) e sem dar retorno nas tarefas vencidas (Feito, Fazendo, Passar para outro dia ou Pedir exclusão), o app não abre. Tarefa passada 2 vezes ou 2 dias em "Fazendo" sobe para o chefe, que fica travado até registrar que verificou. Diretores não são travados.
- **Login:** cada pessoa entra com um usuário e uma senha que a gerência cadastra na aba Equipe. Ninguém precisa de e-mail. Diretores, gerente geral e administradores criam logins e trocam senhas.
- **Banco de dados:** Supabase, um só para o time inteiro, com atualização ao vivo entre os celulares.
- **IA:** a função `ia` no Supabase chama o Claude para sugerir as tarefas da reunião e montar a agenda pela fala.
- **Relatório da semana:** no dia da reunião dos líderes, antes dela, cada líder conta a semana por voz no Meu dia (resultado, equipe, cliente, apoio e ele mesmo) e marca o humor e quanto sente que avançou. A IA junta com os números do app e faz um resumo para a reunião, com pontos a elogiar, a melhorar e o dia a dia, visto por ele e pelos chefes acima. O chefe decide se chama o líder para uma conversa individual. O que ele falou só ele lê. O dia normal da reunião muda no Painel (padrão: quinta); o gerente pode trocar a data de uma semana só, para a loja dele. Só aparece depois de rodar [`supabase/evolucao.sql`](supabase/evolucao.sql), que cria as regras de privacidade.
- **Voz:** reconhecimento de voz do navegador (Chrome no Android). No iPhone, o microfone do teclado.

Sem o Supabase configurado, o app abre em **modo de demonstração**, com os dados só no aparelho.

## Como ligar (uma vez)

1. **Criar o projeto no Supabase** (supabase.com, plano gratuito), região São Paulo.
2. **Criar o banco:** em *SQL Editor*, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em *Run*. Depois rode, trocando `aires` pelo seu usuário:
   ```sql
   insert into public.admins (login) values ('aires');
   ```
3. **Criar o seu login:** em *Authentication > Users > Add user > Create new user*, use o e-mail `aires@castelo.app` (seu usuário + `@castelo.app`; é só um endereço interno, não recebe nada), a sua senha, e marque *Auto Confirm User*. Os logins do resto do time você cria pelo próprio app, na aba Equipe.
4. **Publicar a função `usuarios`** (é ela que cria os logins e troca senhas): *Edge Functions > Deploy a new function*, nome `usuarios`, colando [`supabase/functions/usuarios/index.ts`](supabase/functions/usuarios/index.ts).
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

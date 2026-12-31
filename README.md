# Elite do Varejo

App das tarefas das reuniões, agenda do dia e metas do Castelo Supermercados. Abre no navegador do celular e pode ser instalado na tela inicial, como um aplicativo (PWA).

- **Telas:** Meu dia, Atividades, Checklist, Reuniões, Metas e Lojas, Equipe e Painel (só diretoria).
- **Rotina do líder:** todos, inclusive colaboradores. Sem o 5W2H da semana aprovado (mínimo 3 tarefas ligadas a uma meta) e sem dar retorno nas tarefas vencidas (Feito, Fazendo, Passar para outro dia ou Pedir exclusão), o app não abre. Tarefa passada 2 vezes ou 2 dias em "Fazendo" sobe para o chefe, que fica travado até registrar que verificou. Diretores não são travados.
- **Atividades:** uma tela só para o dia, hora a hora, e para os próximos dias (`vAtiv` e `dayItems` em `js/app.js`). No alto, `vPills` escolhe Minhas, Minha equipe, Para conferir ou Todas; embaixo, `vPrazos` monta uma faixa por prazo, cada uma com a sua cor: atrasadas vermelho, hoje azul, esta semana verde-água, próximas roxo. O 5W2H tem etiqueta laranja. Na equipe, cada pessoa é uma linha que abre. A diária da própria pessoa fica em `agendas` (trabalho) ou `agpes` (pessoal) e só tem o ✓; 5W2H e o que o chefe passa ficam em `tasks`, com cobrança e conferência. Quem decide é `atPlano`: para cobrar também as diárias de trabalho, basta ela valer só para as pessoais. Nada foi movido no banco.
- **Só faturamento:** a meta do app é só a de faturamento. Quebra (eficiência operacional), lucro, despesas, sacola, ticket médio, clientes, hora extra e turnover estão em `GT_FORA` (`js/app.js`): não aparecem, não contam na nota e não são importados, mas o que há no banco fica guardado. Para um deles voltar, tire o código dele de `GT_FORA` (e ponha em `DASH`, se for ter barra fixa); os textos de ajuda (`HOW`) e a planilha modelo citam só o faturamento.
- **Painel da página inicial:** no topo do Meu dia, a barra do faturamento do mês (`vDash` em `js/app.js`): o realizado sobre a meta acumulada até o último dia lançado, parando em 100%. Outro bloco conta as tarefas da pessoa: atrasadas, para hoje, próximas e feitas no mês (`tarCount`; as pessoais não contam).
- **Importar do Power BI:** botão na página inicial e em Metas, só para a diretoria (`pbiForm` em `js/app.js`). Lê o CSV ou Excel da tabela diária do relatório "Metas, quebras e consumo diário" do Sysmo e preenche a venda e a meta do dia em `goals`; as colunas dos indicadores que estão fora do app são ignoradas. Sem as colunas Empresa e Departamento, a pessoa escolhe a loja e o departamento (ou o nome do arquivo sugere: "F01 Padaria.csv"). Importar de novo corrige o dia que mudou, sem duplicar; a venda de hoje fica de fora. Loja fechada aos domingos: a meta deles é dividida pelos outros dias (`semDomingo`; a original fica em `diariaRel`). A meta cadastrada à mão não é trocada. Havendo a da loja toda, a dos setores e a das categorias, só uma entra na conta (`semTotal` e `semDobro`).
- **Lançar meta:** a tela `#lancar` (`js/meta.js`), só para a diretoria, aberta por Metas. Escolhe a loja e o mês, mostra a venda do mesmo mês nos dois anos anteriores (sem ano anterior completo, a média dos três últimos meses cheios) e aceita a meta da loja, o crescimento em %, a do setor ou a da categoria: o que é digitado em cima é repartido embaixo. Salvar grava uma meta por categoria em `goals`, com `origem: "app"` e a meta de cada dia pela venda dos dias da semana; feriados e, se a loja não abriu nas últimas 4 semanas, domingos ficam com zero. Essas metas valem no lugar da total do Power BI (`appVale` e `appTodos` em `js/app.js`). A F07 é pontual: um valor só para a loja, no mês em que houver. **Atualizar vendas** lê o relatório do Sysmo em árvore (Empresa, Ano, Departamento, Categoria, dia; .xlsx), grava na tabela `vendas` e preenche o realizado das metas com `origem: "app"`. Precisa de [`supabase/vendas.sql`](supabase/vendas.sql). As vendas ficam só no banco: nunca ponha o arquivo neste repositório.
- **Nota e ranking:** nota de 0 a 100 por loja e por setor (`notaDe` em `js/app.js`): meta de faturamento, checklist e tarefas feitas no prazo e conferidas pelo chefe. Os pesos (padrão 50, 30 e 20) ficam em `config/notapesos`; a diretoria muda em Metas (no banco, o gerente geral também grava em `config`). Quem é da loja não recebe os dados das outras, então o app da diretoria ou do gerente geral grava só as notas em `config/notas-AAAA-MM` (`notaPub`); o mês anterior ainda muda até o dia 5. Não precisa de SQL próprio, mas o checklist precisa do `checklist.sql`.
- **Tarefa ligada à meta:** ao criar a tarefa, a IA sugere o indicador (`metaSug`; sem a IA, um palpite pelas palavras) e o chefe confirma ou troca quando confere (`metaTipo` e `metaOk` na tarefa). A tela do ranking compara as tarefas confirmadas com o resultado da meta.
- **Com quem:** uma atividade (tarefa, 5W2H ou diária) pode ter convidados. Quem usa o app recebe o convite no Meu dia e aceita ou recusa; vê só aquela atividade. Regras em [`supabase/convites.sql`](supabase/convites.sql).
- **Login:** cada pessoa entra com um usuário e uma senha que a gerência cadastra na aba Equipe. Ninguém precisa de e-mail. Diretores, gerente geral e administradores criam logins e trocam senhas.
- **Quem vê o quê:** o nível sai do cadastro da Equipe (cargo, loja, setor, "Responde a" e, para quem é da rede, os setores das lojas que acompanha). Tarefas e 5W2H: a diretoria vê tudo; a rede, os setores marcados; o gerente, a própria loja; o líder, o próprio setor; todos veem a equipe abaixo deles. Reuniões: quem participou e os chefes de quem conduziu. Indicadores: quem é da loja vê todos os setores dela, e só dela. Para valer no banco, rode [`supabase/acesso-por-nivel.sql`](supabase/acesso-por-nivel.sql) depois do `schema.sql`.
- **Banco de dados:** Supabase, um só para o time inteiro, com atualização ao vivo entre os celulares.
- **Planejamento privado:** só a própria pessoa e os chefes acima dela veem o planejamento diário; as atividades pessoais (🔒) e o texto falado, só a própria pessoa. No banco, quem garante isso é [`supabase/agenda-privada.sql`](supabase/agenda-privada.sql), rodado uma vez depois do `schema.sql`.
- **IA:** a função `ia` no Supabase chama o Claude para sugerir as tarefas da reunião e montar a agenda pela fala.
- **Relatório da semana:** no dia da reunião dos líderes, antes dela, cada líder conta a semana por voz no Meu dia (resultado, equipe, cliente, apoio e ele mesmo) e marca o humor e quanto sente que avançou. A IA junta com os números do app e faz um resumo para a reunião, com pontos a elogiar, a melhorar e o dia a dia, visto por ele e pelos chefes acima. O chefe decide se chama o líder para uma conversa individual. O que ele falou só ele lê. O dia normal da reunião muda no Painel (padrão: quinta); o gerente pode trocar a data de uma semana só, para a loja dele. Só aparece depois de rodar [`supabase/evolucao.sql`](supabase/evolucao.sql), que cria as regras de privacidade.
- **Minha liderança:** a tela `#lideranca`, aberta por uma linha no Meu dia (`js/lideranca.js`). O líder se autoavalia nas 10 CCs, e a equipe responde sobre os 21 princípios, de 1 a 5, em `responder.html`, por link ou QR code, sem login e sem nome. Cada princípio fica verde (média de 4 para cima), amarelo (de 3 até menos de 4) ou vermelho (abaixo de 3), já com uma resposta. Recomeça a cada trimestre. O semáforo é visto pelo líder, pelo chefe direto e pela diretoria; a autoavaliação e o ponto que ele escolhe trabalhar, só por ele. Não conta na nota. Só aparece depois de rodar [`supabase/lideranca.sql`](supabase/lideranca.sql). O QR code usa o qrcode-generator 2.0.4 (`js/vendor/qrcode.js`, licença MIT).
- **Checklist:** a diretoria, o gerente geral ou o coordenador da rede vai ao setor e marca cada ponto (Faz, Não faz, Não se aplica). Cada conferência fica em `checklists`, com loja, setor, data, pontos e o percentual de acertos (`pct`); os pontos de cada setor ficam em `ckmodelos` e são ajustados no app. O do açougue começa com um rascunho (`CK_RASC` em `js/app.js`), e os resultados dele ficam com `rascunho: true`. Regras em [`supabase/checklist.sql`](supabase/checklist.sql), já incluídas no `tudo-de-uma-vez.sql`.
- **Regras dos setores:** ficam na aba Checklist, em ordem de prioridade, guardadas em `ckmodelos` com o código `regras~setor` (mesma proteção dos pontos, sem SQL novo). Podem ser divididas em tópicos (uma linha com `top: true` é o título). Entram digitadas, coladas ou por arquivo (.xlsx, .csv, .txt); linha terminada em dois-pontos, ou a coluna Tópico da planilha, vira tópico.
- **PDF:** as regras, o checklist em branco e o checklist feito saem em A4 (`pdfRegras` e `pdfChecklist` em `js/app.js`), com o jsPDF 4.2.1 (`js/vendor/jspdf.js`, licença MIT), baixado só quando alguém pede um PDF.
- **Visual:** letra pequena e poucas caixas; o microfone fica fixo no canto inferior direito (`#fab`) e grava conforme a tela (`fabFor` em `js/app.js`). O "Como" do 5W2H é guardado com um passo por linha e aparece como lista; os passos feitos ficam em `howOk`.
- **Voz:** reconhecimento de voz do navegador (Chrome no Android). No iPhone, o microfone do teclado.

Sem o Supabase configurado, o app abre em **modo de demonstração**, com os dados só no aparelho.

## Como ligar (uma vez)

1. **Criar o projeto no Supabase** (supabase.com, plano gratuito), região São Paulo.
2. **Criar o banco:** em *SQL Editor*, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em *Run*. Depois rode, trocando `aires` pelo seu usuário:
   ```sql
   insert into public.admins (login) values ('aires');
   ```
   Em seguida, cole e rode [`supabase/tudo-de-uma-vez.sql`](supabase/tudo-de-uma-vez.sql): são as regras de privacidade e de acesso (agenda, convites, nível, relatório da semana e checklist), na ordem certa.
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

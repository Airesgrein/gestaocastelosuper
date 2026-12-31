-- Elite do Varejo: tudo o que falta no banco, na ordem certa. Cole inteiro no SQL Editor do Supabase e clique em Run, uma vez.
-- Pode repetir sem problema. Junta, sem mudar nada: agenda-privada.sql, convites.sql, acesso-por-nivel.sql, evolucao.sql, checklist.sql e visitas.sql.

-- ===== agenda-privada.sql =====
-- Privacidade do planejamento diário (Agenda). Rode uma vez no SQL Editor do Supabase, depois de publicar o app novo (pode repetir sem problema).
--   agendas: atividades de trabalho. Leem e alteram a própria pessoa e os chefes acima dela (chefe, chefe do chefe...).
--   agpes:   atividades pessoais e o texto falado. Só a própria pessoa.
-- O id dos dois é <pessoa>_<AAAA-MM-DD>; a pessoa sai do id, para ninguém gravar em nome de outro.

-- Quem está logado e todos abaixo dele na hierarquia da Equipe.
create or replace function public.minha_equipe() returns setof text
language sql stable security definer set search_path = public as $$
  with recursive eq(id) as (
    select id from docs where col = 'people' and lower(data ->> 'login') = my_login()
    union
    select d.id from docs d join eq on d.col = 'people' and d.data ->> 'managerId' = eq.id
  )
  select id from eq;
$$;
-- Só quem está logado.
create or replace function public.minhas_pessoas() returns setof text
language sql stable security definer set search_path = public as $$
  select id from docs where col = 'people' and lower(data ->> 'login') = my_login();
$$;
revoke execute on function public.minha_equipe(), public.minhas_pessoas() from public, anon;
grant execute on function public.minha_equipe(), public.minhas_pessoas() to authenticated;

begin;
-- Agendas já gravadas: passa o texto falado e as atividades pessoais para "agpes".
-- As palavras são as mesmas do app (PES_RE e TRAB_RE em js/app.js): mude nos dois.
create function pg_temp.pessoal(i jsonb) returns boolean language sql immutable as $$
  select case when jsonb_typeof(i -> 'pes') = 'boolean' then (i ->> 'pes')::boolean else (
    select t ~ '\y(dormir|acordar|banho|caminhada|caminhar|corrida|academia|musculacao|pilates|natacao|futebol|familia|filh[oa]s?|espos[oa]|marido|namorad[oa]|igreja|missa|culto|orar|oracao|biblia|dentista|descansar|lazer|(para|pra) casa|em casa)\y|^(treinar?|treino|almoc(o|ar)|jantar|cafe da manha|tomar cafe|correr)( (n?[ao]s? )?(perna|braco|peito|costas)s?)?$'
       and t !~ '\y(lojas?|cd|setor(es)?|equipe|time|clientes?|fornecedor(es)?|reuniao|gerentes?|lider(es)?|colaborador(es)?|gondolas?|estoque|vendas?|entregas?|pedidos?)\y'
    from (select btrim(translate(lower(coalesce(i ->> 'txt', '')), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')) as t) x) end;
$$;
create function pg_temp.itens(d jsonb, p boolean) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(case when p then i || '{"pes": true}' else i end order by n) filter (where pg_temp.pessoal(i) = p), '[]')
  from jsonb_array_elements(case when jsonb_typeof(d -> 'items') = 'array' then d -> 'items' else '[]' end) with ordinality as e(i, n);
$$;
create temp table antigas on commit drop as
  select id, data from public.docs
  where col = 'agendas' and (coalesce(data ->> 'transcript', '') <> '' or jsonb_array_length(pg_temp.itens(data, true)) > 0)
  for update;
insert into public.docs as x (col, id, data)
  select 'agpes', id, jsonb_build_object('personId', data -> 'personId', 'date', data -> 'date', 'updatedAt', data -> 'updatedAt',
    'transcript', coalesce(data ->> 'transcript', ''), 'items', pg_temp.itens(data, true))
  from antigas
on conflict (col, id) do update set updated_at = now(), data = x.data || jsonb_build_object(
  'transcript', coalesce(nullif(x.data ->> 'transcript', ''), excluded.data ->> 'transcript'),
  'items', coalesce(x.data -> 'items', '[]') || coalesce((select jsonb_agg(n) from jsonb_array_elements(excluded.data -> 'items') n
    where not exists (select 1 from jsonb_array_elements(coalesce(x.data -> 'items', '[]')) v where v ->> 'id' = n ->> 'id')), '[]'));
update public.docs d set updated_at = now(), data = (d.data - 'transcript') || jsonb_build_object('items', pg_temp.itens(d.data, false))
  from antigas a where d.col = 'agendas' and d.id = a.id;
drop function pg_temp.itens(jsonb, boolean), pg_temp.pessoal(jsonb);

-- Regras "restrictive": somam-se às que já existem e só apertam estes dois tipos de registro.
drop policy if exists "agenda privada leitura" on public.docs;
drop policy if exists "agenda privada inclusao" on public.docs;
drop policy if exists "agenda privada alteracao" on public.docs;
drop policy if exists "agenda privada exclusao" on public.docs;
create policy "agenda privada leitura" on public.docs as restrictive for select to authenticated
  using (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end);
create policy "agenda privada inclusao" on public.docs as restrictive for insert to authenticated
  with check (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end);
create policy "agenda privada alteracao" on public.docs as restrictive for update to authenticated
  using (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end)
  with check (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end);
create policy "agenda privada exclusao" on public.docs as restrictive for delete to authenticated
  using (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end);
commit;


-- ===== convites.sql =====
-- Convites para atividades ("Com quem"). Rode uma vez no SQL Editor do Supabase, depois de publicar o app novo (pode repetir sem problema).
--   convites: a cópia da atividade que o convidado vê. Só quem convidou grava.
--   convresp: a resposta (aceitou ou recusou). Só o convidado grava.
-- Leem os dois registros apenas quem convidou e o convidado. O id é <quem convidou>~<convidado>~<origem>;
-- as pessoas saem do id, para ninguém convidar ou responder em nome de outro.

-- Só quem está logado (a mesma função de agenda-privada.sql).
create or replace function public.minhas_pessoas() returns setof text
language sql stable security definer set search_path = public as $$
  select id from docs where col = 'people' and lower(data ->> 'login') = my_login();
$$;
revoke execute on function public.minhas_pessoas() from public, anon;
grant execute on function public.minhas_pessoas() to authenticated;

-- Lista para escolher quem convidar, de qualquer loja: só nome, cargo e loja, sem telefone nem usuário.
create or replace function public.pessoas_convite() returns table (id text, nome text, cargo text, papel text, loja text)
language sql stable security definer set search_path = public as $$
  select d.id, d.data ->> 'name', d.data ->> 'titulo', d.data ->> 'role', d.data ->> 'loja'
  from docs d where d.col = 'people' and is_member();
$$;
revoke execute on function public.pessoas_convite() from public, anon;
grant execute on function public.pessoas_convite() to authenticated;

begin;
-- Regras "restrictive": somam-se às que já existem e só apertam estes dois tipos de registro.
drop policy if exists "convites leitura" on public.docs;
drop policy if exists "convites inclusao" on public.docs;
drop policy if exists "convites alteracao" on public.docs;
drop policy if exists "convites exclusao" on public.docs;
create policy "convites leitura" on public.docs as restrictive for select to authenticated
  using (case when col in ('convites', 'convresp') then split_part(id, '~', 1) in (select public.minhas_pessoas())
    or split_part(id, '~', 2) in (select public.minhas_pessoas()) else true end);
create policy "convites inclusao" on public.docs as restrictive for insert to authenticated
  with check (case col when 'convites' then split_part(id, '~', 1) in (select public.minhas_pessoas())
    when 'convresp' then split_part(id, '~', 2) in (select public.minhas_pessoas()) else true end);
create policy "convites alteracao" on public.docs as restrictive for update to authenticated
  using (case col when 'convites' then split_part(id, '~', 1) in (select public.minhas_pessoas())
    when 'convresp' then split_part(id, '~', 2) in (select public.minhas_pessoas()) else true end)
  with check (case col when 'convites' then split_part(id, '~', 1) in (select public.minhas_pessoas())
    when 'convresp' then split_part(id, '~', 2) in (select public.minhas_pessoas()) else true end);
create policy "convites exclusao" on public.docs as restrictive for delete to authenticated
  using (case col when 'convites' then split_part(id, '~', 1) in (select public.minhas_pessoas())
    when 'convresp' then split_part(id, '~', 2) in (select public.minhas_pessoas()) else true end);
commit;


-- ===== acesso-por-nivel.sql =====
-- Acesso por nível, loja e setor. Rode uma vez no SQL Editor do Supabase, depois de publicar o app novo (pode repetir sem problema).
-- O nível sai do cadastro da Equipe:
--   diretoria (cargo Diretor, ou administrador): tudo, menos a agenda de quem não é da equipe dele.
--   rede (loja "Rede" ou em branco, e Gerente geral): os setores das lojas marcados na ficha da pessoa. Gerente geral: todos.
--   gerente (cargo Gerente, com loja): todas as pessoas da própria loja.
--   setor (os demais, com loja): as pessoas do próprio setor na própria loja. Colaborador vê só o que é dele.
-- Isso vale para o que é reservado: tarefas e 5W2H. Reuniões: quem participou, quem registrou e os chefes de quem conduziu.
-- Indicadores (metas e resultados): quem é da rede vê todas as lojas; quem é da loja vê todos os setores da própria loja, e só dela.
-- Todos veem também o que é da equipe abaixo deles ("Responde a").
-- As mesmas regras estão em js/app.js (acessoDe e podeVer): mude nos dois.

begin;

-- Mesmo setor com nomes diferentes ("01 – Reposição" e "Reposição"; Açougue conta como Perecíveis). Igual a depKey no app.
create or replace function public.setor_chave(s text) returns text
language sql immutable as $$
  select case when t like '%repos%' then 'reposicao' when t like '%caixa%' or t like 'frente%' then 'frente'
    when t like '%perec%' or t like '%acoug%' then 'pereciveis' when t like '%padar%' then 'padaria' else t end
  from (select regexp_replace(btrim(translate(lower(coalesce(s, '')), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')), '^[0-9]+\s*[–-]?\s*', '') as t) x;
$$;

-- Quem está logado e todos abaixo dele na hierarquia da Equipe (a mesma função de agenda-privada.sql).
create or replace function public.minha_equipe() returns setof text
language sql stable security definer set search_path = public as $$
  with recursive eq(id) as (
    select id from docs where col = 'people' and lower(data ->> 'login') = my_login()
    union
    select d.id from docs d join eq on d.col = 'people' and d.data ->> 'managerId' = eq.id
  )
  select id from eq;
$$;

-- A pessoa "p" está no alcance de quem tem o acesso "a"? (A equipe abaixo dele entra à parte.)
create or replace function public.no_alcance(a jsonb, p jsonb) returns boolean
language sql immutable as $$
  select case a ->> 'nivel'
    when 'diretoria' then true
    when 'gerente' then coalesce(p ->> 'loja', '') = a ->> 'loja'
    when 'setor' then coalesce(p ->> 'loja', '') = a ->> 'loja' and a ->> 'setor' <> '' and public.setor_chave(p ->> 'setor') = a ->> 'setor'
      and coalesce(p ->> 'role', '') <> 'gerente'
    when 'rede' then coalesce(p ->> 'loja', '') not in ('', 'Rede') and (a -> 'setores' ? '*' or a -> 'setores' ? public.setor_chave(p ->> 'setor'))
    else false end;
$$;

-- O acesso de quem está logado, calculado uma vez por consulta.
create or replace function public.meu_acesso() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p record; adm boolean; a jsonb; eq jsonb; begin
  adm := exists (select 1 from admins where lower(login) = my_login());
  select id, data into p from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1;
  if p.id is null and not adm then return '{"nivel": "nenhum"}'; end if;
  select coalesce(jsonb_agg(e), '[]') into eq from minha_equipe() e;
  a := jsonb_build_object('eu', coalesce(p.id, ''),
    'nivel', case when adm or p.data ->> 'role' = 'diretor' then 'diretoria'
      when p.data ->> 'role' = 'gerente_geral' or coalesce(p.data ->> 'loja', '') in ('', 'Rede') then 'rede'
      when p.data ->> 'role' = 'gerente' then 'gerente' else 'setor' end,
    'loja', coalesce(p.data ->> 'loja', ''),
    'setor', case when p.data ->> 'role' = 'colaborador' then '' else setor_chave(p.data ->> 'setor') end,
    'setores', case when p.data ->> 'role' = 'gerente_geral' then '["*"]'::jsonb
      when jsonb_typeof(p.data -> 'setoresLojas') = 'array' then (select coalesce(jsonb_agg(setor_chave(s)), '[]') from jsonb_array_elements_text(p.data -> 'setoresLojas') s)
      else '[]'::jsonb end,
    'lanca', coalesce(p.data ->> 'lancaResultado' = 'true', false) or my_login() in ('quelli', 'pedro'),
    'equipe', eq);
  return a || jsonb_build_object('pessoas', eq || (select coalesce(jsonb_agg(id), '[]') from docs
    where col = 'people' and no_alcance(a, data)));
end $$;

create or replace function public.pode_ver(a jsonb, p_col text, p_id text, d jsonb) returns boolean
language plpgsql immutable as $$
begin
  if a ->> 'nivel' = 'nenhum' then return false; end if;
  if p_col = 'agendas' then return a -> 'equipe' ? left(p_id, -11); end if; -- sempre só a pessoa e os chefes acima dela
  if a ->> 'nivel' = 'diretoria' then return true; end if;
  return coalesce(case p_col
    when 'people' then a ->> 'nivel' = 'rede' or a -> 'equipe' ? p_id or coalesce(d ->> 'loja', '') in ('', 'Rede', a ->> 'loja')
    when 'tasks' then a -> 'pessoas' ? coalesce(d ->> 'ownerId', '') or a -> 'equipe' ? coalesce(d ->> 'createdBy', '')
    when 'plans' then a -> 'pessoas' ? coalesce(d ->> 'personId', '')
    when 'ausencias' then a -> 'equipe' ? coalesce(d ->> 'personId', '')
    when 'uso' then a -> 'equipe' ? p_id
    when 'meetings' then a -> 'equipe' ? coalesce(d ->> 'leaderId', '') or a -> 'equipe' ? coalesce(d ->> 'createdBy', '') or coalesce(d -> 'participants', '[]') ? (a ->> 'eu')
    when 'goals' then (a ->> 'lanca')::boolean or a ->> 'nivel' = 'rede' or d ->> 'loja' = a ->> 'loja'
    when 'metas' then (a ->> 'lanca')::boolean or (a ->> 'nivel' = 'rede' and a -> 'setores' ? '*') -- um registro só, com todas as lojas
    else true end, false);
end $$;

-- Gravar: só o que a pessoa vê. Resultado das metas: diretoria, quem lança, gerente geral e o gerente da loja. O líder só olha.
create or replace function public.pode_gravar(a jsonb, p_col text, p_id text, d jsonb) returns boolean
language sql immutable as $$
  select public.pode_ver(a, p_col, p_id, d) and case p_col
    when 'goals' then a ->> 'nivel' in ('diretoria', 'gerente') or (a ->> 'lanca')::boolean or (a ->> 'nivel' = 'rede' and a -> 'setores' ? '*')
    when 'uso' then p_id = a ->> 'eu' or a ->> 'nivel' = 'diretoria'
    else true end;
$$;

revoke execute on function public.minha_equipe(), public.meu_acesso() from public, anon;
grant execute on function public.minha_equipe(), public.meu_acesso() to authenticated;

-- Garante que a proteção por linha está ligada e que só membros leem.
alter table public.docs enable row level security;
drop policy if exists "membros leem" on public.docs;
create policy "membros leem" on public.docs for select to authenticated using (public.is_member());

-- Regras "restrictive": somam-se às que já existem e só apertam.
drop policy if exists "acesso por nivel leitura" on public.docs;
drop policy if exists "acesso por nivel inclusao" on public.docs;
drop policy if exists "acesso por nivel alteracao" on public.docs;
drop policy if exists "acesso por nivel exclusao" on public.docs;
create policy "acesso por nivel leitura" on public.docs as restrictive for select to authenticated
  using (public.pode_ver((select public.meu_acesso()), col, id, data));
create policy "acesso por nivel inclusao" on public.docs as restrictive for insert to authenticated
  with check (public.pode_gravar((select public.meu_acesso()), col, id, data));
create policy "acesso por nivel alteracao" on public.docs as restrictive for update to authenticated
  using (public.pode_gravar((select public.meu_acesso()), col, id, data))
  with check (public.pode_gravar((select public.meu_acesso()), col, id, data));
create policy "acesso por nivel exclusao" on public.docs as restrictive for delete to authenticated
  using (public.pode_gravar((select public.meu_acesso()), col, id, data));
commit;


-- ===== evolucao.sql =====
-- Relatório da semana e evolução dos líderes. Rode uma vez no SQL Editor do Supabase (pode repetir sem problema).
-- Sem este arquivo o app não mostra o relatório da semana, para nenhuma resposta ficar aberta ao time todo.
--   relatorios: o que a pessoa falou na semana. Só ela lê e grava.
--   evolucao:   o resumo da IA e as notas de humor e avanço. A própria pessoa grava; ela e os chefes acima dela leem. Ninguém apaga.
--   conversas:  se o chefe chamou para uma conversa individual. Só os chefes acima gravam; a pessoa e eles leem.

-- Quem está logado, na Equipe.
create or replace function public.my_person() returns text
language sql stable security definer set search_path = public as $$
  select id from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1;
$$;

-- Verdadeiro se quem está logado é chefe da pessoa, direto ou mais acima.
create or replace function public.is_boss_of(pid text) returns boolean
language sql stable security definer set search_path = public as $$
  with recursive acima(id) as (
    select data ->> 'managerId' from docs where col = 'people' and docs.id = pid
    union
    select d.data ->> 'managerId' from docs d join acima a on d.col = 'people' and d.id = a.id
  )
  select exists (select 1 from acima where id = my_person());
$$;

-- O app pergunta isto antes de mostrar o relatório da semana.
drop function if exists public.notas_privadas_ok(), public.relatorio_privado_ok(); -- das versões anteriores deste arquivo
create or replace function public.relatorio_privado_v2() returns boolean
language sql stable as $$ select true $$;

revoke execute on function public.my_person(), public.is_boss_of(text), public.relatorio_privado_v2() from public, anon;
grant execute on function public.my_person(), public.is_boss_of(text), public.relatorio_privado_v2() to authenticated;

-- Regras "restrictive": somam-se às que já existem e só apertam estes tipos de registro.
drop policy if exists "notas privadas leitura" on public.docs;
drop policy if exists "notas privadas inclusao" on public.docs;
drop policy if exists "notas privadas alteracao" on public.docs;
drop policy if exists "notas privadas exclusao" on public.docs;
create policy "notas privadas leitura" on public.docs as restrictive for select to authenticated
  using (case col
    when 'relatorios' then data ->> 'personId' = (select public.my_person())
    when 'evolucao' then data ->> 'personId' = (select public.my_person()) or public.is_boss_of(data ->> 'personId')
    when 'conversas' then data ->> 'personId' = (select public.my_person()) or public.is_boss_of(data ->> 'personId')
    else true end);
create policy "notas privadas inclusao" on public.docs as restrictive for insert to authenticated
  with check (case
    when col in ('relatorios', 'evolucao') then coalesce(data ->> 'personId' = (select public.my_person())
      and id = (data ->> 'personId') || '_' || (data ->> 'week'), false)
    when col = 'conversas' then coalesce(public.is_boss_of(data ->> 'personId')
      and id = (data ->> 'personId') || '_' || (data ->> 'week'), false)
    else true end);
create policy "notas privadas alteracao" on public.docs as restrictive for update to authenticated
  using (case
    when col in ('relatorios', 'evolucao') then data ->> 'personId' = (select public.my_person())
    when col = 'conversas' then public.is_boss_of(data ->> 'personId')
    else true end)
  with check (case
    when col in ('relatorios', 'evolucao') then coalesce(data ->> 'personId' = (select public.my_person())
      and id = (data ->> 'personId') || '_' || (data ->> 'week'), false)
    when col = 'conversas' then coalesce(public.is_boss_of(data ->> 'personId')
      and id = (data ->> 'personId') || '_' || (data ->> 'week'), false)
    else true end);
create policy "notas privadas exclusao" on public.docs as restrictive for delete to authenticated
  using (case col
    when 'relatorios' then data ->> 'personId' = (select public.my_person())
    when 'evolucao' then false
    when 'conversas' then false
    else true end);

-- Confere se as 16 regras entraram; se faltar alguma, para com erro.
do $$ begin
  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'docs' and permissive = 'RESTRICTIVE') < 16 then
    raise exception 'Faltou alguma regra. Rode o arquivo inteiro de novo.';
  end if;
end $$;

-- Conferência: cada pessoa, o nível que o cadastro dá a ela e o que falta preencher na aba Equipe.
select data ->> 'name' as nome, n.nivel, coalesce(nullif(data ->> 'loja', ''), '(em branco)') as loja, data ->> 'setor' as setor,
  concat_ws('; ', case when coalesce(data ->> 'loja', '') = '' then 'marcar a loja' end,
    case when n.nivel = 'setor' and coalesce(data ->> 'setor', '') = '' then 'marcar o setor' end,
    case when n.nivel = 'rede' and data ->> 'role' <> 'gerente_geral' and coalesce(data -> 'setoresLojas', '[]') = '[]' then 'marcar os setores das lojas que acompanha' end,
    case when n.nivel <> 'diretoria' and coalesce(data ->> 'managerId', '') = '' then 'marcar o chefe' end) as falta
from public.docs, lateral (select case when data ->> 'role' = 'diretor' then 'diretoria'
  when data ->> 'role' = 'gerente_geral' or coalesce(data ->> 'loja', '') in ('', 'Rede') then 'rede'
  when data ->> 'role' = 'gerente' then 'gerente' else 'setor' end as nivel) n
where col = 'people' order by 2, 3, 1;

-- ===== checklist.sql =====
-- Checklist de qualidade por setor. Rode uma vez no SQL Editor do Supabase, depois de acesso-por-nivel.sql (pode repetir sem problema).
-- Se visitas.sql já foi rodado, rode-o de novo depois deste: ele acrescenta às regras daqui o checklist feito em visita.
--   ckmodelos:  os processos de cada setor (regras, atividades, pontos e fluxogramas). Todos leem; quem confere e os gerentes alteram.
--   checklists: cada conferência terminada. Quem confere vê todas; a rede, os setores marcados na ficha; quem é da loja, as da própria loja.
-- Quem confere: administrador, diretor, gerente geral e coordenador da rede (loja "Rede" ou em branco).
-- As mesmas regras estão em js/app.js (confereP, alteraP e podeVer): mude nos dois.

begin;

create or replace function public.confere_checklist() returns boolean
language sql stable security definer set search_path = public as $$
  select case when p.data is null then exists (select 1 from admins where lower(login) = my_login())
    else p.data ->> 'role' in ('diretor', 'gerente_geral')
      or (p.data ->> 'role' = 'coordenador' and coalesce(p.data ->> 'loja', '') in ('', 'Rede'))
      or exists (select 1 from admins where lower(login) = my_login()) end
  from (select 1) u left join lateral (select data from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1) p on true;
$$;

-- Quem escreve os processos do setor (ckmodelos): quem confere e os gerentes. Fazer o checklist continua só com quem confere.
create or replace function public.altera_processos() returns boolean
language sql stable security definer set search_path = public as $$
  select public.confere_checklist() or coalesce((select data ->> 'role' = 'gerente' from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1), false);
$$;

create or replace function public.pode_ver_checklist(a jsonb, d jsonb) returns boolean
language sql immutable as $$
  select coalesce(case when a ->> 'nivel' = 'diretoria' or (a ->> 'lanca')::boolean then true
    when a ->> 'nivel' = 'rede' then a -> 'setores' ? '*' or a -> 'setores' ? public.setor_chave(d ->> 'setor')
    when a ->> 'nivel' in ('gerente', 'setor') then d ->> 'loja' = a ->> 'loja' else false end, false);
$$;

revoke execute on function public.confere_checklist(), public.altera_processos() from public, anon;
grant execute on function public.confere_checklist(), public.altera_processos() to authenticated;

-- Regras "restrictive": somam-se às que já existem e só apertam estes dois tipos de registro.
drop policy if exists "checklist leitura" on public.docs;
drop policy if exists "checklist inclusao" on public.docs;
drop policy if exists "checklist alteracao" on public.docs;
drop policy if exists "checklist exclusao" on public.docs;
create policy "checklist leitura" on public.docs as restrictive for select to authenticated
  using (col <> 'checklists' or (select public.confere_checklist()) or public.pode_ver_checklist((select public.meu_acesso()), data));
create policy "checklist inclusao" on public.docs as restrictive for insert to authenticated
  with check (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist()) or (col = 'ckmodelos' and (select public.altera_processos())));
create policy "checklist alteracao" on public.docs as restrictive for update to authenticated
  using (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist()) or (col = 'ckmodelos' and (select public.altera_processos())))
  with check (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist()) or (col = 'ckmodelos' and (select public.altera_processos())));
create policy "checklist exclusao" on public.docs as restrictive for delete to authenticated
  using (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist()) or (col = 'ckmodelos' and (select public.altera_processos())));
commit;

-- Conferência: deve listar 4 regras.
select policyname from pg_policies where tablename = 'docs' and policyname like 'checklist%';

-- ===== visitas.sql =====
-- Agenda de visitas às lojas. Rode uma vez no SQL Editor do Supabase, depois de acesso-por-nivel.sql e checklist.sql (pode repetir sem problema).
-- Se rodar o checklist.sql de novo, rode este em seguida: ele refaz duas regras do checklist.
--   visitas: o id é <quem visita>~<código>. Só a própria pessoa marca, muda e exclui.
--   Leem: quem marcou, os chefes acima dela e a diretoria. Se a loja foi avisada, também o gerente dela e os líderes dos setores visitados.
--   checklists: quem está numa visita faz o checklist só daquela loja e daqueles setores, e lê só os que ele mesmo fez.
-- As mesmas regras estão em js/visitas.js e em podeVer (js/app.js): mude nos dois.

begin;

-- O cadastro de quem está logado, se ele pode fazer visitas.
create or replace function public.visitante() returns jsonb
language sql stable security definer set search_path = public as $$
  select data from (select data, translate(lower(btrim(coalesce(data ->> 'titulo', ''))), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') as t
    from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1) p
  where data ->> 'role' in ('diretor', 'gerente_geral', 'comprador', 'gerente')
    or (data ->> 'role' = 'coordenador' and coalesce(data ->> 'loja', '') in ('', 'Rede'))
    or t ~ '^gerente.*(prevenc|compra)';
$$;

-- Gerente de loja: visita só as outras lojas.
create or replace function public.gerente_de_loja(p jsonb) returns boolean
language sql immutable as $$
  select coalesce(p ->> 'role' = 'gerente' and coalesce(p ->> 'loja', '') not in ('', 'Rede'), false);
$$;

create or replace function public.pode_marcar_visita(p_id text, d jsonb, p jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p is not null and split_part(p_id, '~', 1) in (select minhas_pessoas())
    and d ->> 'loja' in ('F01', 'F03', 'F05', 'F07', 'F09', 'F11') and jsonb_typeof(d -> 'setores') = 'array'
    and not (gerente_de_loja(p) and d ->> 'loja' = p ->> 'loja'), false);
$$;

create or replace function public.pode_ver_visita(a jsonb, p_id text, d jsonb) returns boolean
language sql immutable as $$
  select coalesce(a ->> 'nivel' = 'diretoria' or a -> 'equipe' ? split_part(p_id, '~', 1)
    or (d ->> 'aviso' = 'true' and a ->> 'loja' <> '' and d ->> 'loja' = a ->> 'loja' and (a ->> 'nivel' = 'gerente'
      or (a ->> 'nivel' = 'setor' and a ->> 'setor' <> '' and exists (
        select 1 from jsonb_array_elements_text(case when jsonb_typeof(d -> 'setores') = 'array' then d -> 'setores' else '[]' end) s
        where public.setor_chave(s) = a ->> 'setor')))), false);
$$;

-- O checklist "d" é de uma visita de quem está logado, na loja e num setor dela?
-- O do gerente de outra loja leva "semNota": aparece, mas não entra na nota do ranking.
create or replace function public.checklist_de_visita(d jsonb, p jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(d ->> 'porId' in (select minhas_pessoas()) and (not gerente_de_loja(p) or d ->> 'semNota' = 'true')
    and exists (select 1 from docs v where v.col = 'visitas' and v.id = d ->> 'visitaId' and pode_marcar_visita(v.id, v.data, p)
      and v.data ->> 'loja' = d ->> 'loja' and v.data -> 'setores' ? (d ->> 'setor')), false);
$$;

-- O app só mostra as visitas quando esta função existe.
create or replace function public.visitas_ok() returns boolean language sql immutable as $$ select true $$;

revoke execute on function public.visitante(), public.pode_marcar_visita(text, jsonb, jsonb), public.checklist_de_visita(jsonb, jsonb), public.visitas_ok() from public, anon;
grant execute on function public.visitante(), public.pode_marcar_visita(text, jsonb, jsonb), public.checklist_de_visita(jsonb, jsonb), public.visitas_ok() to authenticated;

-- Regras "restrictive": somam-se às que já existem e só apertam este tipo de registro.
drop policy if exists "visitas leitura" on public.docs;
drop policy if exists "visitas inclusao" on public.docs;
drop policy if exists "visitas alteracao" on public.docs;
drop policy if exists "visitas exclusao" on public.docs;
create policy "visitas leitura" on public.docs as restrictive for select to authenticated
  using (col <> 'visitas' or public.pode_ver_visita((select public.meu_acesso()), id, data));
create policy "visitas inclusao" on public.docs as restrictive for insert to authenticated
  with check (col <> 'visitas' or public.pode_marcar_visita(id, data, (select public.visitante())));
create policy "visitas alteracao" on public.docs as restrictive for update to authenticated
  using (col <> 'visitas' or split_part(id, '~', 1) in (select public.minhas_pessoas()))
  with check (col <> 'visitas' or public.pode_marcar_visita(id, data, (select public.visitante())));
create policy "visitas exclusao" on public.docs as restrictive for delete to authenticated
  using (col <> 'visitas' or split_part(id, '~', 1) in (select public.minhas_pessoas()));

-- Checklist: as mesmas regras de checklist.sql, mais o checklist feito na visita. Alterar e excluir continuam só com quem confere.
drop policy if exists "checklist leitura" on public.docs;
drop policy if exists "checklist inclusao" on public.docs;
create policy "checklist leitura" on public.docs as restrictive for select to authenticated
  using (col <> 'checklists' or (select public.confere_checklist()) or public.pode_ver_checklist((select public.meu_acesso()), data)
    or (data ? 'visitaId' and data ->> 'porId' in (select public.minhas_pessoas())));
create policy "checklist inclusao" on public.docs as restrictive for insert to authenticated
  with check (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist())
    or (col = 'ckmodelos' and (select public.altera_processos()))
    or (col = 'checklists' and public.checklist_de_visita(data, (select public.visitante()))));
commit;

-- Conferência: deve listar 4 regras.
select policyname from pg_policies where tablename = 'docs' and policyname like 'visitas%';

-- Acesso por nível, loja e setor. Rode uma vez no SQL Editor do Supabase, depois de publicar o app novo (pode repetir sem problema).
-- O nível sai do cadastro da Equipe:
--   diretoria (cargo Diretor, ou administrador): tudo, menos a agenda de quem não é da equipe dele.
--   rede (loja "Rede" ou em branco, e Gerente geral): os setores das lojas marcados na ficha da pessoa. Gerente geral: todos.
--   gerente (cargo Gerente, com loja): todas as pessoas da própria loja.
--   setor (os demais, com loja): as pessoas do próprio setor na própria loja. Colaborador vê só o que é dele.
-- Isso vale para o que é reservado: tarefas e 5W2H. Reuniões: quem participou, quem registrou e os chefes de quem conduziu.
-- Indicadores (metas e resultados): quem é da loja vê todos os setores da própria loja, e só dela.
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
    when 'goals' then (a ->> 'lanca')::boolean or case when a ->> 'nivel' = 'rede'
      then coalesce(d ->> 'loja', '') in ('', 'Rede') or a -> 'setores' ? '*' or a -> 'setores' ? public.setor_chave(d ->> 'setor')
      else d ->> 'loja' = a ->> 'loja' end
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

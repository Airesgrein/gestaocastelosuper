-- Aprendizado: os testes pessoais do líder (DISC, Roda da vida e V20).
-- Rode uma vez no SQL Editor do Supabase, depois do lideranca.sql (pode repetir sem problema, não apaga respostas).
--   apr_testes: uma linha por teste feito, com a hora em que a pessoa aceitou que os gestores vejam o resultado.
-- A pessoa lê e apaga o que é dela. O chefe direto e a diretoria recebem só o resultado:
--   DISC: os pontos de cada letra, nunca as escolhas.
--   Roda da vida: as notas, a área escolhida e as ações, menos Saúde e disposição, Relacionamento amoroso
--   e Relação com algo maior (áreas 1, 8 e 12), que não saem do banco para mais ninguém.
--   V20: a área profissional e as metas dela. As outras áreas e a carta, só se a pessoa abrir.
-- Quem não respondeu não aparece para o chefe. A tabela fica fechada; o app só passa pelas funções abaixo.
begin;

create table if not exists public.apr_testes (
  person_id text not null, teste text not null check (teste in ('disc', 'roda', 'v20')),
  feito date not null, respostas jsonb not null, aceito_em timestamptz not null,
  primary key (person_id, teste, feito)
);
alter table public.apr_testes enable row level security;
revoke all on public.apr_testes from public, anon, authenticated;

create or replace function public.apr_hoje() returns date
language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- Quando dá para responder de novo: DISC e V20, 1 ano depois; Roda da vida, 6 meses depois.
create or replace function public.apr_volta(p_teste text, p_feito date) returns date
language sql immutable as $$ select (p_feito + case p_teste when 'roda' then interval '6 months' else interval '1 year' end)::date $$;

-- As partes do V20 que a pessoa abriu para os gestores. O que não estiver na lista fica fechado.
create or replace function public.apr_partes(r jsonb) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_agg(k), '[]') from unnest(array['pessoal', 'relacional', 'espiritual', 'carta']) k where jsonb_typeof(r) = 'array' and r ? k
$$;

-- Devolve a resposta conferida e só com os campos esperados; vazio se algo estiver errado.
create or replace function public.apr_confere(p_teste text, r jsonb) returns jsonb
language plpgsql immutable as $$
declare x jsonb; ac jsonb := '[]'; a int; k text; ar jsonb := '{}';
begin
  if p_teste = 'disc' then
    -- 20 grupos; em cada um, a letra da frase mais parecida e a da menos parecida. Ex.: "DS".
    if jsonb_typeof(r) is distinct from 'array' or jsonb_array_length(r) <> 20 then return null; end if;
    for x in select * from jsonb_array_elements(r) loop
      if jsonb_typeof(x) <> 'string' or (x #>> '{}') !~ '^[DISC][DISC]$' or left(x #>> '{}', 1) = right(x #>> '{}', 1) then return null; end if;
    end loop;
    return r;
  elsif p_teste = 'roda' then
    if jsonb_typeof(r) is distinct from 'object' or jsonb_typeof(r -> 'notas') is distinct from 'array' or jsonb_array_length(r -> 'notas') <> 12 then return null; end if;
    for x in select * from jsonb_array_elements(r -> 'notas') loop
      if jsonb_typeof(x) <> 'number' or (x #>> '{}') !~ '^([1-9]|10)$' then return null; end if;
    end loop;
    if coalesce(r ->> 'area', '') !~ '^([0-9]|1[0-2])$' then return null; end if; -- 0: preferiu não escolher
    a := (r ->> 'area')::int;
    if jsonb_typeof(r -> 'acoes') = 'array' then
      if jsonb_array_length(r -> 'acoes') > 3 then return null; end if;
      for x in select * from jsonb_array_elements(r -> 'acoes') loop
        if jsonb_typeof(x) <> 'string' or length(x #>> '{}') > 200 then return null; end if;
        if btrim(x #>> '{}') <> '' then ac := ac || to_jsonb(btrim(x #>> '{}')); end if;
      end loop;
    end if;
    return jsonb_build_object('notas', r -> 'notas', 'area', a, 'acoes', ac);
  elsif p_teste = 'v20' then
    if jsonb_typeof(r) is distinct from 'object' or jsonb_typeof(r -> 'areas') is distinct from 'object' or jsonb_typeof(r -> 'carta') is distinct from 'string'
      or jsonb_typeof(r -> 'metas') is distinct from 'array' or length(r ->> 'carta') > 6000 or jsonb_array_length(r -> 'metas') > 5 then return null; end if;
    foreach k in array array['pessoal', 'profissional', 'relacional', 'espiritual'] loop
      if jsonb_typeof(r -> 'areas' -> k) is distinct from 'array' or jsonb_array_length(r -> 'areas' -> k) <> 5 then return null; end if;
      for x in select * from jsonb_array_elements(r -> 'areas' -> k) loop
        if jsonb_typeof(x) <> 'string' or length(x #>> '{}') > 1000 then return null; end if;
      end loop;
      ar := ar || jsonb_build_object(k, r -> 'areas' -> k);
    end loop;
    for x in select * from jsonb_array_elements(r -> 'metas') loop
      if coalesce(x ->> 'area', '') not in ('pessoal', 'profissional', 'relacional', 'espiritual') or length(coalesce(x ->> 'oque', '')) not between 1 and 200
        or length(coalesce(x ->> 'numero', '')) > 80 or length(coalesce(x ->> 'guardiao', '')) > 80 or coalesce(x ->> 'quando', '') !~ '^([0-9]{4}-[0-9]{2}-[0-9]{2})?$' then return null; end if;
      ac := ac || jsonb_build_object('area', x ->> 'area', 'oque', x ->> 'oque', 'numero', coalesce(x ->> 'numero', ''), 'quando', coalesce(x ->> 'quando', ''), 'guardiao', coalesce(x ->> 'guardiao', ''));
    end loop;
    return jsonb_build_object('areas', ar, 'carta', r ->> 'carta', 'metas', ac, 'abre', apr_partes(r -> 'abre'));
  end if;
  return null;
end $$;

-- O que o chefe e a diretoria recebem de um teste.
create or replace function public.apr_visivel(p_teste text, r jsonb) returns jsonb
language sql immutable as $$
  select case p_teste
    when 'disc' then (select jsonb_build_object('pontos', jsonb_object_agg(l, p)) from (
      select l, (select sum((left(e, 1) = l)::int - (right(e, 1) = l)::int) from jsonb_array_elements_text(r) e) p
      from unnest(array['D', 'I', 'S', 'C']) l) z)
    when 'roda' then jsonb_build_object('notas', (select jsonb_agg(case when i in (1, 8, 12) then 'null'::jsonb else v end order by i)
        from jsonb_array_elements(r -> 'notas') with ordinality u(v, i)))
      || case when (r ->> 'area')::int in (0, 1, 8, 12) then '{}'::jsonb else jsonb_build_object('area', r -> 'area', 'acoes', r -> 'acoes') end
    when 'v20' then jsonb_build_object(
        'areas', (select jsonb_object_agg(key, value) from jsonb_each(r -> 'areas') where key = 'profissional' or r -> 'abre' ? key),
        'metas', (select coalesce(jsonb_agg(m), '[]') from jsonb_array_elements(r -> 'metas') m where m ->> 'area' = 'profissional' or r -> 'abre' ? (m ->> 'area')))
      || case when r -> 'abre' ? 'carta' then jsonb_build_object('carta', r -> 'carta') else '{}'::jsonb end
  end
$$;

-- O último resultado de cada teste de quem está logado.
create or replace function public.apr_meu() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(teste, jsonb_build_object('feito', feito, 'volta', apr_volta(teste, feito),
    'refaz', apr_volta(teste, feito) <= apr_hoje(), 'respostas', respostas)), '{}')
  from (select distinct on (teste) * from apr_testes where person_id = lid_eu() order by teste, feito desc) x
$$;

-- Os líderes que respondem direto a quem está logado; para a diretoria, todos. Só vem quem fez algum teste.
create or replace function public.apr_equipe() returns jsonb
language sql stable security definer set search_path = public as $$
  with eu as (select (select id from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1) as id,
    exists (select 1 from admins where lower(login) = my_login())
      or exists (select 1 from docs where col = 'people' and lower(data ->> 'login') = my_login() and data ->> 'role' = 'diretor') as dir),
  ult as (select distinct on (person_id, teste) * from apr_testes order by person_id, teste, feito desc)
  select coalesce(jsonb_object_agg(id, testes), '{}') from (
    select d.id, jsonb_object_agg(u.teste, apr_visivel(u.teste, u.respostas) || jsonb_build_object('feito', u.feito)) testes
    from docs d cross join eu join ult u on u.person_id = d.id
    where d.col = 'people' and coalesce(d.data ->> 'role', 'colaborador') <> 'colaborador' and d.id is distinct from eu.id
      and (eu.dir or d.data ->> 'managerId' = eu.id)
    group by d.id) x
$$;

-- Só salva com o aceite marcado, e só quando já passou o prazo do teste anterior.
create or replace function public.apr_salvar(p_teste text, p_respostas jsonb, p_aceito boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare eu text := lid_eu(); r jsonb := apr_confere(p_teste, p_respostas);
begin
  if eu is null or r is null or p_aceito is not true then return false; end if;
  if exists (select 1 from apr_testes where person_id = eu and teste = p_teste and apr_volta(teste, feito) > apr_hoje()) then return false; end if;
  insert into apr_testes values (eu, p_teste, apr_hoje(), r, now()) on conflict do nothing;
  return found;
end $$;

-- A pessoa muda o que os gestores veem do V20 dela, sem mexer nas respostas.
create or replace function public.apr_abrir(p_abre jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare eu text := lid_eu();
begin
  if eu is null then return false; end if;
  update apr_testes set respostas = jsonb_set(respostas, '{abre}', apr_partes(p_abre)) where person_id = eu and teste = 'v20';
  return found;
end $$;

-- A pessoa mudou de ideia: apaga as respostas dela naquele teste, também as antigas.
create or replace function public.apr_apagar(p_teste text) returns boolean
language plpgsql security definer set search_path = public as $$
declare eu text := lid_eu();
begin
  if eu is null then return false; end if;
  delete from apr_testes where person_id = eu and teste = p_teste;
  return true;
end $$;

revoke execute on function public.apr_hoje(), public.apr_volta(text, date), public.apr_confere(text, jsonb), public.apr_partes(jsonb), public.apr_visivel(text, jsonb),
  public.apr_meu(), public.apr_equipe(), public.apr_salvar(text, jsonb, boolean), public.apr_abrir(jsonb), public.apr_apagar(text) from public, anon, authenticated;
grant execute on function public.apr_meu(), public.apr_equipe(), public.apr_salvar(text, jsonb, boolean), public.apr_abrir(jsonb), public.apr_apagar(text) to authenticated;
commit;

-- Conferência: deve listar 1 tabela, com "protegida" = true.
select relname as tabela, relrowsecurity as protegida from pg_class
where relnamespace = 'public'::regnamespace and relkind = 'r' and relname = 'apr_testes';

-- Minha liderança: autoavaliação do líder nas 10 CCs e questionário anônimo da equipe sobre os 21 princípios.
-- Rode uma vez no SQL Editor do Supabase (pode repetir sem problema, não apaga respostas). Sem este arquivo o app não mostra a novidade.
--   lid_auto:      a autoavaliação. Leem o próprio líder, o chefe direto dele e a diretoria.
--   lid_foco:      o ponto que o líder escolheu trabalhar. Só ele lê.
--   lid_link:      o código do link e do QR code de cada líder.
--   lid_respostas: as notas da equipe, sem nome, sem usuário e sem horário. Ninguém lê pelo app:
--                  o líder, o chefe direto dele e a diretoria recebem só a cor de cada princípio.
-- Quem respondeu a autoavaliação antiga, de 10 frases, faz a nova no lugar dela.
-- As tabelas ficam fechadas; o app só passa pelas funções abaixo.
begin;

create table if not exists public.lid_auto (
  person_id text not null, periodo text not null, notas int[] not null, primary key (person_id, periodo)
);
create table if not exists public.lid_foco (person_id text primary key, foco text not null);
create table if not exists public.lid_link (person_id text primary key, token text not null unique);
create table if not exists public.lid_respostas (
  person_id text not null, periodo text not null,
  aparelho text not null, -- código embaralhado, diferente para cada líder e trimestre: só impede responder duas vezes no mesmo celular
  notas int[] not null, primary key (person_id, periodo, aparelho)
);
alter table public.lid_auto enable row level security;
alter table public.lid_foco enable row level security;
alter table public.lid_link enable row level security;
alter table public.lid_respostas enable row level security;
revoke all on public.lid_auto, public.lid_foco, public.lid_link, public.lid_respostas from public, anon, authenticated;

-- Trimestre atual, no horário de Brasília. Ex.: 2027-T1.
create or replace function public.lid_periodo() returns text
language sql stable as $$ select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY"-T"Q') $$;

create or replace function public.lid_notas_ok(n int[], qtd int) returns boolean
language sql immutable as $$
  select coalesce(array_ndims(n) = 1 and cardinality(n) = qtd and array_position(n, null) is null and 1 <= all (n) and 5 >= all (n), false)
$$;

-- Quem está logado, se for líder (todo cargo menos colaborador). Vazio para os outros.
create or replace function public.lid_eu() returns text
language sql stable security definer set search_path = public as $$
  select id from docs where col = 'people' and lower(data ->> 'login') = my_login()
    and coalesce(data ->> 'role', 'colaborador') <> 'colaborador' order by id limit 1
$$;

-- Cor de cada princípio, pela média: verde de 4 para cima, amarelo de 3 até menos de 4, vermelho abaixo de 3.
create or replace function public.lid_cores(pid text, per text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_agg(case when m >= 4 then 'g' when m >= 3 then 'y' else 'r' end order by i)
  from (select u.i, avg(u.v) m from lid_respostas r, unnest(r.notas) with ordinality u(v, i)
        where r.person_id = pid and r.periodo = per group by u.i) x
$$;

-- Tudo o que a tela do líder mostra. Só devolve o que é de quem está logado.
create or replace function public.lid_meu() returns jsonb
language plpgsql security definer set search_path = public as $$
declare eu text := lid_eu(); per text := lid_periodo(); ant text;
begin
  if eu is null then return jsonb_build_object('lider', false); end if;
  insert into lid_link values (eu, replace(gen_random_uuid()::text, '-', '')) on conflict do nothing;
  select max(periodo) into ant from lid_respostas where person_id = eu and periodo < per;
  return jsonb_build_object('lider', true, 'periodo', per,
    'perguntas', 50, -- quantas frases a autoavaliação tem: 5 para cada CC, na ordem de LID_CC em js/lideranca.js
    'token', (select token from lid_link where person_id = eu),
    'foco', (select foco from lid_foco where person_id = eu),
    'auto', (select to_jsonb(notas) from lid_auto where person_id = eu and periodo = per),
    'n', (select count(*) from lid_respostas where person_id = eu and periodo = per),
    'cores', lid_cores(eu, per),
    'antes', ant, 'coresAntes', lid_cores(eu, ant));
end $$;

-- O semáforo dos líderes que respondem direto a quem está logado; para a diretoria, o de todos.
-- A autoavaliação vai junto só se for a nova, de 50 frases: a antiga foi respondida com o aviso de que só o líder veria.
create or replace function public.lid_equipe() returns jsonb
language sql stable security definer set search_path = public as $$
  with eu as (select (select id from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1) as id,
    exists (select 1 from admins where lower(login) = my_login())
      or exists (select 1 from docs where col = 'people' and lower(data ->> 'login') = my_login() and data ->> 'role' = 'diretor') as dir)
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'n', r.n, 'cores', lid_cores(d.id, lid_periodo()),
    'auto', (select to_jsonb(notas) from lid_auto where person_id = d.id and periodo = lid_periodo() and cardinality(notas) = 50)) order by d.data ->> 'name'), '[]')
  from docs d cross join eu
  cross join lateral (select count(*) n from lid_respostas where person_id = d.id and periodo = lid_periodo()) r
  where d.col = 'people' and coalesce(d.data ->> 'role', 'colaborador') <> 'colaborador' and d.id is distinct from eu.id
    and (eu.dir or d.data ->> 'managerId' = eu.id)
$$;

create or replace function public.lid_salvar_auto(p_notas int[]) returns boolean
language plpgsql security definer set search_path = public as $$
declare eu text := lid_eu();
begin
  if eu is null or not lid_notas_ok(p_notas, 50) then return false; end if;
  insert into lid_auto values (eu, lid_periodo(), p_notas) on conflict (person_id, periodo) do update set notas = excluded.notas;
  return true;
end $$;

-- O líder escolhe um ponto para trabalhar, ou tira (vazio). c1 a c10 são as CCs; p1 a p21, os princípios.
create or replace function public.lid_escolher(p_foco text) returns boolean
language plpgsql security definer set search_path = public as $$
declare eu text := lid_eu();
begin
  if eu is null then return false; end if;
  if coalesce(p_foco, '') = '' then delete from lid_foco where person_id = eu; return true; end if;
  if p_foco !~ '^(c([1-9]|10)|p([1-9]|1[0-9]|2[01]))$' then return false; end if;
  insert into lid_foco values (eu, p_foco) on conflict (person_id) do update set foco = excluded.foco;
  return true;
end $$;

-- As duas funções da página do liderado, sem login. Só funcionam com o código do link.
create or replace function public.lid_abrir(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nome', d.data ->> 'name', 'periodo', lid_periodo())
  from lid_link l join docs d on d.col = 'people' and d.id = l.person_id
  where l.token = p_token and coalesce(d.data ->> 'role', 'colaborador') <> 'colaborador'
$$;

create or replace function public.lid_responder(p_token text, p_aparelho text, p_notas int[]) returns text
language plpgsql security definer set search_path = public as $$
declare pid text; per text := lid_periodo(); q int;
begin
  select l.person_id into pid from lid_link l join docs d on d.col = 'people' and d.id = l.person_id
    where l.token = p_token and coalesce(d.data ->> 'role', 'colaborador') <> 'colaborador';
  if pid is null then return 'link'; end if;
  if not lid_notas_ok(p_notas, 21) or length(coalesce(p_aparelho, '')) not between 16 and 80 then return 'notas'; end if;
  if (select count(*) from lid_respostas where person_id = pid and periodo = per) >= 300 then return 'cheio'; end if;
  insert into lid_respostas values (pid, per, md5(pid || '|' || per || '|' || p_aparelho), p_notas) on conflict do nothing;
  get diagnostics q = row_count;
  return case when q = 1 then 'ok' else 'repetida' end;
end $$;

revoke execute on function public.lid_periodo(), public.lid_notas_ok(int[], int), public.lid_eu(), public.lid_cores(text, text),
  public.lid_meu(), public.lid_equipe(), public.lid_salvar_auto(int[]), public.lid_escolher(text),
  public.lid_abrir(text), public.lid_responder(text, text, int[]) from public, anon, authenticated;
grant execute on function public.lid_meu(), public.lid_equipe(), public.lid_salvar_auto(int[]), public.lid_escolher(text) to authenticated;
grant execute on function public.lid_abrir(text), public.lid_responder(text, text, int[]) to anon, authenticated;
commit;

-- Conferência: deve listar 4 tabelas, todas com "protegida" = true.
select relname as tabela, relrowsecurity as protegida from pg_class
where relnamespace = 'public'::regnamespace and relkind = 'r' and relname like 'lid\_%' order by 1;

-- Histórico de vendas por dia, loja, departamento e categoria, usado na tela Lançar meta, e o lançamento do faturamento do dia pelo líder ou gerente.
-- Rode uma vez no SQL Editor do Supabase, depois do tudo-de-uma-vez.sql (pode repetir sem problema: não apaga nada).
-- Só a diretoria lê e grava estas vendas. O gerente e o líder recebem o realizado pelas metas, com o acesso por nível que já existe.
-- Fica fora da tabela "docs" para não ser baixado inteiro por cada celular.

begin;

create table if not exists public.vendas (
  loja text not null check (loja ~ '^F[0-9]{2}$'),
  dep text not null,          -- o mesmo código de setor do app: reposicao, frente, pereciveis, padaria
  cat text not null,          -- o nome da categoria no arquivo, sem o número
  dia date not null,
  valor numeric(14,2) not null,
  primary key (loja, dia, dep, cat)
);

alter table public.vendas enable row level security;
revoke all on public.vendas from anon, authenticated;
grant select, insert, update on public.vendas to authenticated;

drop policy if exists "vendas leitura" on public.vendas;
drop policy if exists "vendas inclusao" on public.vendas;
drop policy if exists "vendas alteracao" on public.vendas;
create policy "vendas leitura" on public.vendas for select to authenticated
  using ((select public.is_member() and public.meu_acesso() ->> 'nivel' = 'diretoria'));
create policy "vendas inclusao" on public.vendas for insert to authenticated
  with check ((select public.is_member() and public.meu_acesso() ->> 'nivel' = 'diretoria'));
create policy "vendas alteracao" on public.vendas for update to authenticated
  using ((select public.is_member() and public.meu_acesso() ->> 'nivel' = 'diretoria'))
  with check ((select public.is_member() and public.meu_acesso() ->> 'nivel' = 'diretoria'));

-- O que a tela precisa de uma loja, já somado: poucos KB, em vez de milhares de linhas.
--   de, ate: primeiro e último dia com venda.   mes: [setor, categoria, "AAAA-MM", valor].
--   dias: dias em que a loja vendeu.   dom: ["AAAA-MM", venda dos domingos].   sem: [setor, dia da semana (0 = domingo), venda] nas últimas 13 semanas.
--   par: [setor, categoria, venda] do mesmo mês do ano anterior, só até o mesmo dia de "ate", para o último mês não ser comparado com um mês mais comprido.
create or replace function public.vendas_resumo(p_loja text) returns jsonb
language sql stable security invoker set search_path = public as $$
  with v as materialized (select dep, cat, dia, valor from vendas where loja = p_loja),
    t as (select dia, sum(valor) as valor from v group by dia having sum(valor) > 0),
    u as (select max(dia) as ate, min(dia) as de from t)
  select jsonb_build_object('de', u.de, 'ate', u.ate,
    'mes', (select coalesce(jsonb_agg(jsonb_build_array(dep, cat, mes, valor)), '[]') from (select dep, cat, to_char(dia, 'YYYY-MM') as mes, sum(valor) as valor from v group by 1, 2, 3) m),
    'dias', (select coalesce(jsonb_agg(dia order by dia), '[]') from t),
    'dom', (select coalesce(jsonb_agg(jsonb_build_array(mes, valor)), '[]') from (select to_char(dia, 'YYYY-MM') as mes, sum(valor) as valor from t where extract(dow from dia) = 0 group by 1) d),
    'par', (select coalesce(jsonb_agg(jsonb_build_array(dep, cat, valor)), '[]') from (select dep, cat, sum(valor) as valor from v where dia between (date_trunc('month', u.ate) - interval '1 year')::date and (u.ate - interval '1 year')::date group by 1, 2) p),
    'sem', (select coalesce(jsonb_agg(jsonb_build_array(dep, dow, valor)), '[]') from (select dep, extract(dow from dia)::int as dow, sum(valor) as valor from v where dia > u.ate - 91 group by 1, 2) s))
  from u;
$$;

-- As vendas de cada dia de uma loja no período: [setor, categoria, dia, valor]. Preenche o realizado das metas lançadas no app.
create or replace function public.vendas_dias(p_loja text, p_de date, p_ate date) returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(dep, cat, dia, valor)), '[]') from vendas where loja = p_loja and dia between p_de and p_ate;
$$;

revoke execute on function public.vendas_resumo(text), public.vendas_dias(text, date, date) from public, anon;
grant execute on function public.vendas_resumo(text), public.vendas_dias(text, date, date) to authenticated;

-- Faturamento do dia, categoria por categoria: o líder lança as do setor dele; o gerente, as de qualquer setor da loja dele; a diretoria, qualquer uma.
-- Passa por aqui, e não pela tabela, para o líder poder lançar a venda sem poder mexer na meta. p_valores: {"id da meta": valor}, com todas as do setor.
-- O que foi digitado fica em "lanc" (valor, quem e quando) e não muda mais quando o relatório de vendas chega; o relatório corrige só o "real".
drop function if exists public.lanca_dia(text, text, date, numeric);
create or replace function public.lanca_dia(p_loja text, p_setor text, p_dia date, p_valores jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare a jsonb := meu_acesso(); dir boolean; pode boolean; papel text; hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  k text := p_dia::text; dep text := setor_chave(p_setor); ids text[]; v numeric; g record; saida jsonb := '[]';
begin
  if not is_member() then raise exception 'sem_acesso' using errcode = '42501'; end if;
  dir := a ->> 'nivel' = 'diretoria';
  select data ->> 'role' into papel from docs where col = 'people' and id = a ->> 'eu';
  pode := dep <> '' and (dir or (a ->> 'lanca')::boolean or papel = 'gerente_geral'
    or (a ->> 'nivel' = 'gerente' and a ->> 'loja' = p_loja)
    or (a ->> 'nivel' = 'setor' and papel = 'lider' and a ->> 'loja' = p_loja and a ->> 'setor' = dep));
  if not coalesce(pode, false) then raise exception 'sem_acesso' using errcode = '42501'; end if;
  -- Até 3 dias atrás, para o sábado poder ser lançado na segunda, e a véspera de um feriado, na volta (DIAS_LANCA em js/app.js).
  if p_dia is null or p_dia > hoje or (not dir and p_dia < hoje - 3) then raise exception 'dia'; end if;
  -- Trava as metas do setor, para dois lançamentos ao mesmo tempo não se atropelarem.
  perform 1 from docs where col = 'goals' and data ->> 'loja' = p_loja and data ->> 'tipo' = 'faturamento' and setor_chave(data ->> 'setor') = dep order by id for update;
  -- As metas por categoria lançadas no app; sem elas, a total do setor; sem ela, as por categoria.
  select array_agg(id) into ids from (
    select id, dense_rank() over (order by case when data ->> 'origem' = 'app' and coalesce(data ->> 'categoria', '') <> '' then 1 when coalesce(data ->> 'categoria', '') = '' then 2 else 3 end) as r
    from docs where col = 'goals' and data ->> 'loja' = p_loja and data ->> 'tipo' = 'faturamento' and data ->> 'status' = 'ativa'
      and setor_chave(data ->> 'setor') = dep and data ->> 'inicio' <= k and data ->> 'fim' >= k) x where r = 1;
  if ids is null then raise exception 'sem_meta'; end if;
  if jsonb_typeof(p_valores) is distinct from 'object' or not p_valores ?& ids then raise exception 'faltam'; end if;
  if not dir and exists (select 1 from docs where col = 'goals' and id = any(ids) and data -> 'lanc' ? k) then raise exception 'ja_lancado'; end if;
  for g in select id, data from docs where col = 'goals' and id = any(ids) order by id loop
    if jsonb_typeof(p_valores -> g.id) <> 'number' then raise exception 'valor'; end if;
    v := round((p_valores ->> g.id)::numeric, 2);
    if v < 0 or v > 100000000 then raise exception 'valor'; end if;
    -- O dia que já veio do relatório continua com o número do relatório; fica só o registro de quem lançou. A diretoria corrige os dois.
    if dir or not (coalesce(g.data -> 'real', '{}') ? k) then
      g.data := g.data || jsonb_build_object('real', coalesce(g.data -> 'real', '{}') || jsonb_build_object(k, v), 'realBy', coalesce(g.data -> 'realBy', '{}') || jsonb_build_object(k, a ->> 'eu'));
    end if;
    g.data := g.data || jsonb_build_object('lanc', coalesce(g.data -> 'lanc', '{}') || jsonb_build_object(k, jsonb_build_object('v', v, 'por', a ->> 'eu', 'em', now())));
    update docs set data = g.data, updated_at = now(), updated_by = auth.uid() where col = 'goals' and id = g.id;
    saida := saida || jsonb_build_array(jsonb_build_object('id', g.id, 'data', g.data));
  end loop;
  return saida;
end $$;
revoke execute on function public.lanca_dia(text, text, date, jsonb) from public, anon;
grant execute on function public.lanca_dia(text, text, date, jsonb) to authenticated;
commit;

-- Conferência: deve listar 3 regras.
select policyname from pg_policies where tablename = 'vendas';

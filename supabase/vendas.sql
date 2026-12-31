-- Histórico de vendas por dia, loja, departamento e categoria, usado na tela Lançar meta.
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
commit;

-- Conferência: deve listar 3 regras.
select policyname from pg_policies where tablename = 'vendas';

-- Página Resultados: a quebra por dia, loja, departamento e categoria (eficiência operacional) e quem vê os resultados de cada loja.
-- Rode uma vez no SQL Editor do Supabase, depois do vendas.sql (pode repetir sem problema: não apaga nada).

begin;

-- 1. A quebra, no mesmo formato das vendas. Só a diretoria lê e grava; os outros recebem o realizado pelas metas.
create table if not exists public.quebras (
  loja text not null check (loja ~ '^F[0-9]{2}$'),
  dep text not null,
  cat text not null,
  dia date not null,
  valor numeric(14,2) not null, -- a perda, em número positivo
  primary key (loja, dia, dep, cat)
);
alter table public.quebras enable row level security;
revoke all on public.quebras from anon, authenticated;
grant select, insert, update on public.quebras to authenticated;
drop policy if exists "quebras leitura" on public.quebras;
drop policy if exists "quebras inclusao" on public.quebras;
drop policy if exists "quebras alteracao" on public.quebras;
create policy "quebras leitura" on public.quebras for select to authenticated
  using ((select public.is_member() and public.meu_acesso() ->> 'nivel' = 'diretoria'));
create policy "quebras inclusao" on public.quebras for insert to authenticated
  with check ((select public.is_member() and public.meu_acesso() ->> 'nivel' = 'diretoria'));
create policy "quebras alteracao" on public.quebras for update to authenticated
  using ((select public.is_member() and public.meu_acesso() ->> 'nivel' = 'diretoria'))
  with check ((select public.is_member() and public.meu_acesso() ->> 'nivel' = 'diretoria'));

-- de, ate: primeiro e último dia com quebra.   mes: [setor, categoria, "AAAA-MM", valor].
create or replace function public.quebras_resumo(p_loja text) returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object('de', (select min(dia) from quebras where loja = p_loja), 'ate', (select max(dia) from quebras where loja = p_loja),
    'mes', (select coalesce(jsonb_agg(jsonb_build_array(dep, cat, mes, valor)), '[]') from (select dep, cat, to_char(dia, 'YYYY-MM') as mes, sum(valor) as valor from quebras where loja = p_loja group by 1, 2, 3) m));
$$;
create or replace function public.quebras_dias(p_loja text, p_de date, p_ate date) returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(dep, cat, dia, valor)), '[]') from quebras where loja = p_loja and dia between p_de and p_ate;
$$;
revoke execute on function public.quebras_resumo(text), public.quebras_dias(text, date, date) from public, anon;
grant execute on function public.quebras_resumo(text), public.quebras_dias(text, date, date) to authenticated;

-- 2. Metas e resultados: quem é da rede vê todas as lojas; quem é de uma loja, só a dele. (A mesma função de acesso-por-nivel.sql.)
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

commit;

-- Conferência: deve listar 3 regras.
select policyname from pg_policies where tablename = 'quebras';

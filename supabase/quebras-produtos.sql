-- Os produtos que mais perderam em cada categoria, por loja e mês (perda identificada e não identificada).
-- Rode uma vez no SQL Editor do Supabase, depois do quebras.sql (pode repetir sem problema: não apaga nada).

begin;

create table if not exists public.quebras_produtos (
  loja text not null check (loja ~ '^F[0-9]{2}$'),
  mes text not null check (mes ~ '^[0-9]{4}-[0-9]{2}$'),
  tipo text not null check (tipo in ('id', 'ni')),
  dep text not null,
  cat text not null,
  cod text not null,
  nome text not null,
  valor numeric(14,2) not null, -- a perda, em número positivo; a sobra do inventário fica negativa
  primary key (loja, mes, tipo, dep, cat, cod)
);
alter table public.quebras_produtos enable row level security;
revoke all on public.quebras_produtos from anon, authenticated; -- sem acesso direto: só pelas duas funções abaixo

-- Troca os produtos de um mês pelos do relatório novo, só nas lojas e no tipo que vieram nele. Só a diretoria.
create or replace function public.quebras_produtos_grava(p_mes text, p_tipo text, p_rows jsonb) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare n integer;
begin
  if not coalesce(is_member() and meu_acesso() ->> 'nivel' = 'diretoria', false) then raise exception 'sem_acesso' using errcode = '42501'; end if;
  delete from quebras_produtos where mes = p_mes and tipo = p_tipo and loja in (select distinct r ->> 'loja' from jsonb_array_elements(p_rows) r);
  insert into quebras_produtos (loja, mes, tipo, dep, cat, cod, nome, valor)
    select r ->> 'loja', p_mes, p_tipo, r ->> 'dep', r ->> 'cat', r ->> 'cod', left(r ->> 'nome', 120), (r ->> 'valor')::numeric from jsonb_array_elements(p_rows) r;
  get diagnostics n = row_count; return n;
end $$;

-- Os 10 que mais perderam em cada categoria do departamento: [categoria, produto, valor]. Soma as duas perdas. Quem é de uma loja só consulta a dele.
create or replace function public.quebras_produtos_top(p_loja text, p_mes text, p_dep text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a jsonb := meu_acesso();
begin
  if not coalesce(is_member() and (a ->> 'nivel' in ('diretoria', 'rede') or (a ->> 'lanca')::boolean
    or (a ->> 'nivel' in ('gerente', 'setor') and a ->> 'loja' = p_loja)), false) then raise exception 'sem_acesso' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_array(cat, nome, valor) order by cat, valor desc, nome), '[]') from (
    select cat, max(nome) as nome, sum(valor) as valor, row_number() over (partition by cat order by sum(valor) desc, cod) as pos
    from quebras_produtos where loja = p_loja and mes = p_mes and dep = p_dep group by cat, cod having sum(valor) > 0) x where pos <= 10);
end $$;
revoke execute on function public.quebras_produtos_grava(text, text, jsonb), public.quebras_produtos_top(text, text, text) from public, anon;
grant execute on function public.quebras_produtos_grava(text, text, jsonb), public.quebras_produtos_top(text, text, text) to authenticated;

commit;

-- Conferência: deve listar 2 funções.
select proname from pg_proc where proname like 'quebras_produtos%';

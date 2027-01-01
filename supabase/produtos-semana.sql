-- As duas listas de 10 produtos que o líder atualiza uma vez por semana (Metas > Produtos da semana).
-- Rode uma vez no SQL Editor do Supabase, depois de acesso-por-nivel.sql (pode repetir sem problema: não apaga nada).
--   prodsem: o id é <loja>~<setor>~<segunda-feira da semana>.
--   Grava: o líder, só o setor dele; o gerente, qualquer setor da loja dele; a diretoria, o gerente geral e quem lança resultados, todos.
--   Lê: quem é da rede vê todas as lojas; quem é de uma loja, só a dele.
-- As mesmas regras estão em podeDia e podeVer (js/app.js): mude nos dois.

begin;

create or replace function public.pode_ver_produtos(a jsonb, d jsonb) returns boolean
language sql immutable as $$
  select coalesce(a ->> 'nivel' in ('diretoria', 'rede') or (a ->> 'lanca')::boolean
    or (a ->> 'nivel' in ('gerente', 'setor') and a ->> 'loja' <> '' and d ->> 'loja' = a ->> 'loja'), false);
$$;

create or replace function public.pode_gravar_produtos(p_id text, d jsonb) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare a jsonb := meu_acesso(); papel text; begin
  if not is_member() then return false; end if;
  select data ->> 'role' into papel from docs where col = 'people' and id = a ->> 'eu';
  return coalesce(p_id = (d ->> 'loja') || '~' || (d ->> 'dep') || '~' || (d ->> 'semana')
    and d ->> 'loja' in ('F01', 'F03', 'F05', 'F09', 'F11') and d ->> 'dep' in ('reposicao', 'frente', 'pereciveis', 'padaria')
    and d ->> 'semana' ~ '^\d{4}-\d{2}-\d{2}$' and pg_column_size(d) < 20000
    and (a ->> 'nivel' = 'diretoria' or (a ->> 'lanca')::boolean or papel = 'gerente_geral'
      or (a ->> 'nivel' = 'gerente' and a ->> 'loja' = d ->> 'loja')
      or (a ->> 'nivel' = 'setor' and papel = 'lider' and a ->> 'loja' = d ->> 'loja' and a ->> 'setor' = d ->> 'dep')), false);
end $$;

-- O app só mostra as listas quando esta função existe.
create or replace function public.produtos_semana_ok() returns boolean language sql immutable as $$ select true $$;
revoke execute on function public.pode_gravar_produtos(text, jsonb), public.produtos_semana_ok() from public, anon;
grant execute on function public.pode_gravar_produtos(text, jsonb), public.produtos_semana_ok() to authenticated;

-- Regras "restrictive": somam-se às que já existem e só apertam este tipo de registro.
drop policy if exists "produtos leitura" on public.docs;
drop policy if exists "produtos inclusao" on public.docs;
drop policy if exists "produtos alteracao" on public.docs;
drop policy if exists "produtos exclusao" on public.docs;
create policy "produtos leitura" on public.docs as restrictive for select to authenticated
  using (col <> 'prodsem' or public.pode_ver_produtos((select public.meu_acesso()), data));
create policy "produtos inclusao" on public.docs as restrictive for insert to authenticated
  with check (case when col = 'prodsem' then public.pode_gravar_produtos(id, data) else true end);
create policy "produtos alteracao" on public.docs as restrictive for update to authenticated
  using (case when col = 'prodsem' then public.pode_gravar_produtos(id, data) else true end)
  with check (case when col = 'prodsem' then public.pode_gravar_produtos(id, data) else true end);
create policy "produtos exclusao" on public.docs as restrictive for delete to authenticated
  using (case when col = 'prodsem' then public.pode_gravar_produtos(id, data) else true end);
commit;

-- Conferência: deve listar 4 regras.
select policyname from pg_policies where tablename = 'docs' and policyname like 'produtos%';

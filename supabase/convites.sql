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

-- Conferência: deve listar 4 regras.
select policyname from pg_policies where tablename = 'docs' and policyname like 'convites%';

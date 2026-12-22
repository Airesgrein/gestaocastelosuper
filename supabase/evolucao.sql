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

-- Conferência: deve listar 4 regras.
select policyname from pg_policies where tablename = 'docs' and policyname like 'notas privadas%';

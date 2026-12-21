-- Castelo Tarefas: banco de dados no Supabase.
-- Rode este arquivo inteiro uma vez em: Supabase > SQL Editor > New query > Run.

-- Todos os registros do app (pessoas, reuniões, tarefas, agendas, metas) ficam nesta tabela.
create table if not exists public.docs (
  col text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (col, id)
);

-- Quem administra o app pelo usuário de login (pode entrar mesmo antes de estar cadastrado na Equipe).
create table if not exists public.admins (
  login text primary key
);

-- Usuário de quem está logado: a parte antes do @ do e-mail interno (<usuario>@castelo.app).
create or replace function public.my_login() returns text
language sql stable as $$
  select lower(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1));
$$;

-- Só entra quem é administrador ou está cadastrado na Equipe com esse usuário.
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where lower(login) = my_login())
      or exists (select 1 from docs where col = 'people' and lower(data ->> 'login') = my_login());
$$;

-- Quem pode cadastrar pessoas e criar ou trocar senhas: administradores, diretores e gerente geral.
create or replace function public.is_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where lower(login) = my_login())
      or exists (select 1 from docs where col = 'people' and lower(data ->> 'login') = my_login()
                 and data ->> 'role' in ('diretor', 'gerente_geral'));
$$;
grant execute on function public.is_member() to authenticated;
grant execute on function public.is_manager() to authenticated;

alter table public.docs enable row level security;
alter table public.admins enable row level security;

drop policy if exists "membros leem" on public.docs;
drop policy if exists "membros gravam" on public.docs;
drop policy if exists "membros alteram" on public.docs;
drop policy if exists "membros apagam" on public.docs;
create policy "membros leem" on public.docs for select to authenticated using (public.is_member());
-- A Equipe (col = 'people') e as configurações (col = 'config') só são alteradas pela gerência; o resto, por qualquer membro.
create policy "membros gravam" on public.docs for insert to authenticated
  with check (public.is_member() and (col not in ('people', 'config') or public.is_manager()));
create policy "membros alteram" on public.docs for update to authenticated
  using (public.is_member() and (col not in ('people', 'config') or public.is_manager()))
  with check (public.is_member() and (col not in ('people', 'config') or public.is_manager()));
create policy "membros apagam" on public.docs for delete to authenticated
  using (public.is_member() and (col not in ('people', 'config') or public.is_manager()));

-- Atualização ao vivo entre os celulares.
alter table public.docs replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- Depois de rodar, cadastre o seu usuário como administrador (troque "aires" pelo seu):
-- insert into public.admins (login) values ('aires');
-- e crie o seu login em Authentication > Users > Add user, com o e-mail aires@castelo.app,
-- a sua senha e "Auto Confirm User" marcado. Os demais logins você cria pelo próprio app.

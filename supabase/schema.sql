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

-- Quem administra o app (pode entrar mesmo antes de estar cadastrado na Equipe).
create table if not exists public.admins (
  email text primary key
);

-- Só entra quem é administrador ou está cadastrado na Equipe com o mesmo e-mail do login.
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where lower(email) = lower(auth.jwt() ->> 'email'))
      or exists (select 1 from docs where col = 'people' and lower(data ->> 'email') = lower(auth.jwt() ->> 'email'));
$$;
grant execute on function public.is_member() to authenticated;

alter table public.docs enable row level security;
alter table public.admins enable row level security;

drop policy if exists "membros leem" on public.docs;
drop policy if exists "membros gravam" on public.docs;
drop policy if exists "membros alteram" on public.docs;
drop policy if exists "membros apagam" on public.docs;
create policy "membros leem" on public.docs for select to authenticated using (public.is_member());
create policy "membros gravam" on public.docs for insert to authenticated with check (public.is_member());
create policy "membros alteram" on public.docs for update to authenticated using (public.is_member()) with check (public.is_member());
create policy "membros apagam" on public.docs for delete to authenticated using (public.is_member());

-- Atualização ao vivo entre os celulares.
alter table public.docs replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- Depois de rodar, cadastre o seu e-mail como administrador (troque pelo seu):
-- insert into public.admins (email) values ('seu-email@exemplo.com');

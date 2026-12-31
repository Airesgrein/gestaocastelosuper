-- Checklist de qualidade por setor. Rode uma vez no SQL Editor do Supabase, depois de acesso-por-nivel.sql (pode repetir sem problema).
-- Se visitas.sql já foi rodado, rode-o de novo depois deste: ele acrescenta às regras daqui o checklist feito em visita.
--   ckmodelos:  os processos de cada setor (regras, atividades, pontos e fluxogramas). Todos leem; quem confere e os gerentes alteram.
--   checklists: cada conferência terminada. Quem confere vê todas; a rede, os setores marcados na ficha; quem é da loja, as da própria loja.
-- Quem confere: administrador, diretor, gerente geral e coordenador da rede (loja "Rede" ou em branco).
-- As mesmas regras estão em js/app.js (confereP, alteraP e podeVer): mude nos dois.

begin;

create or replace function public.confere_checklist() returns boolean
language sql stable security definer set search_path = public as $$
  select case when p.data is null then exists (select 1 from admins where lower(login) = my_login())
    else p.data ->> 'role' in ('diretor', 'gerente_geral')
      or (p.data ->> 'role' = 'coordenador' and coalesce(p.data ->> 'loja', '') in ('', 'Rede'))
      or exists (select 1 from admins where lower(login) = my_login()) end
  from (select 1) u left join lateral (select data from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1) p on true;
$$;

-- Quem escreve os processos do setor (ckmodelos): quem confere e os gerentes. Fazer o checklist continua só com quem confere.
create or replace function public.altera_processos() returns boolean
language sql stable security definer set search_path = public as $$
  select public.confere_checklist() or coalesce((select data ->> 'role' = 'gerente' from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1), false);
$$;

create or replace function public.pode_ver_checklist(a jsonb, d jsonb) returns boolean
language sql immutable as $$
  select coalesce(case when a ->> 'nivel' = 'diretoria' or (a ->> 'lanca')::boolean then true
    when a ->> 'nivel' = 'rede' then a -> 'setores' ? '*' or a -> 'setores' ? public.setor_chave(d ->> 'setor')
    when a ->> 'nivel' in ('gerente', 'setor') then d ->> 'loja' = a ->> 'loja' else false end, false);
$$;

revoke execute on function public.confere_checklist(), public.altera_processos() from public, anon;
grant execute on function public.confere_checklist(), public.altera_processos() to authenticated;

-- Regras "restrictive": somam-se às que já existem e só apertam estes dois tipos de registro.
drop policy if exists "checklist leitura" on public.docs;
drop policy if exists "checklist inclusao" on public.docs;
drop policy if exists "checklist alteracao" on public.docs;
drop policy if exists "checklist exclusao" on public.docs;
create policy "checklist leitura" on public.docs as restrictive for select to authenticated
  using (col <> 'checklists' or (select public.confere_checklist()) or public.pode_ver_checklist((select public.meu_acesso()), data));
create policy "checklist inclusao" on public.docs as restrictive for insert to authenticated
  with check (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist()) or (col = 'ckmodelos' and (select public.altera_processos())));
create policy "checklist alteracao" on public.docs as restrictive for update to authenticated
  using (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist()) or (col = 'ckmodelos' and (select public.altera_processos())))
  with check (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist()) or (col = 'ckmodelos' and (select public.altera_processos())));
create policy "checklist exclusao" on public.docs as restrictive for delete to authenticated
  using (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist()) or (col = 'ckmodelos' and (select public.altera_processos())));
commit;

-- Conferência: deve listar 4 regras.
select policyname from pg_policies where tablename = 'docs' and policyname like 'checklist%';

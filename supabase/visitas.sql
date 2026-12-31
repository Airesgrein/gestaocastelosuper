-- Agenda de visitas às lojas. Rode uma vez no SQL Editor do Supabase, depois de acesso-por-nivel.sql e checklist.sql (pode repetir sem problema).
-- Se rodar o checklist.sql de novo, rode este em seguida: ele refaz duas regras do checklist.
--   visitas: o id é <quem visita>~<código>. Só a própria pessoa marca, muda e exclui.
--   Leem: quem marcou, os chefes acima dela e a diretoria. Se a loja foi avisada, também o gerente dela e os líderes dos setores visitados.
--   checklists: quem está numa visita faz o checklist só daquela loja e daqueles setores, e lê só os que ele mesmo fez.
-- As mesmas regras estão em js/visitas.js e em podeVer (js/app.js): mude nos dois.

begin;

-- O cadastro de quem está logado, se ele pode fazer visitas.
create or replace function public.visitante() returns jsonb
language sql stable security definer set search_path = public as $$
  select data from (select data, translate(lower(btrim(coalesce(data ->> 'titulo', ''))), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') as t
    from docs where col = 'people' and lower(data ->> 'login') = my_login() order by id limit 1) p
  where data ->> 'role' in ('diretor', 'gerente_geral', 'comprador', 'gerente')
    or (data ->> 'role' = 'coordenador' and coalesce(data ->> 'loja', '') in ('', 'Rede'))
    or t ~ '^gerente.*(prevenc|compra)';
$$;

-- Gerente de loja: visita só as outras lojas.
create or replace function public.gerente_de_loja(p jsonb) returns boolean
language sql immutable as $$
  select coalesce(p ->> 'role' = 'gerente' and coalesce(p ->> 'loja', '') not in ('', 'Rede'), false);
$$;

create or replace function public.pode_marcar_visita(p_id text, d jsonb, p jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p is not null and split_part(p_id, '~', 1) in (select minhas_pessoas())
    and d ->> 'loja' in ('F01', 'F03', 'F05', 'F07', 'F09', 'F11') and jsonb_typeof(d -> 'setores') = 'array'
    and not (gerente_de_loja(p) and d ->> 'loja' = p ->> 'loja'), false);
$$;

create or replace function public.pode_ver_visita(a jsonb, p_id text, d jsonb) returns boolean
language sql immutable as $$
  select coalesce(a ->> 'nivel' = 'diretoria' or a -> 'equipe' ? split_part(p_id, '~', 1)
    or (d ->> 'aviso' = 'true' and a ->> 'loja' <> '' and d ->> 'loja' = a ->> 'loja' and (a ->> 'nivel' = 'gerente'
      or (a ->> 'nivel' = 'setor' and a ->> 'setor' <> '' and exists (
        select 1 from jsonb_array_elements_text(case when jsonb_typeof(d -> 'setores') = 'array' then d -> 'setores' else '[]' end) s
        where public.setor_chave(s) = a ->> 'setor')))), false);
$$;

-- O checklist "d" é de uma visita de quem está logado, na loja e num setor dela?
-- O do gerente de outra loja leva "semNota": aparece, mas não entra na nota do ranking.
create or replace function public.checklist_de_visita(d jsonb, p jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(d ->> 'porId' in (select minhas_pessoas()) and (not gerente_de_loja(p) or d ->> 'semNota' = 'true')
    and exists (select 1 from docs v where v.col = 'visitas' and v.id = d ->> 'visitaId' and pode_marcar_visita(v.id, v.data, p)
      and v.data ->> 'loja' = d ->> 'loja' and v.data -> 'setores' ? (d ->> 'setor')), false);
$$;

-- O app só mostra as visitas quando esta função existe.
create or replace function public.visitas_ok() returns boolean language sql immutable as $$ select true $$;

revoke execute on function public.visitante(), public.pode_marcar_visita(text, jsonb, jsonb), public.checklist_de_visita(jsonb, jsonb), public.visitas_ok() from public, anon;
grant execute on function public.visitante(), public.pode_marcar_visita(text, jsonb, jsonb), public.checklist_de_visita(jsonb, jsonb), public.visitas_ok() to authenticated;

-- Regras "restrictive": somam-se às que já existem e só apertam este tipo de registro.
drop policy if exists "visitas leitura" on public.docs;
drop policy if exists "visitas inclusao" on public.docs;
drop policy if exists "visitas alteracao" on public.docs;
drop policy if exists "visitas exclusao" on public.docs;
create policy "visitas leitura" on public.docs as restrictive for select to authenticated
  using (col <> 'visitas' or public.pode_ver_visita((select public.meu_acesso()), id, data));
create policy "visitas inclusao" on public.docs as restrictive for insert to authenticated
  with check (col <> 'visitas' or public.pode_marcar_visita(id, data, (select public.visitante())));
create policy "visitas alteracao" on public.docs as restrictive for update to authenticated
  using (col <> 'visitas' or split_part(id, '~', 1) in (select public.minhas_pessoas()))
  with check (col <> 'visitas' or public.pode_marcar_visita(id, data, (select public.visitante())));
create policy "visitas exclusao" on public.docs as restrictive for delete to authenticated
  using (col <> 'visitas' or split_part(id, '~', 1) in (select public.minhas_pessoas()));

-- Checklist: as mesmas regras de checklist.sql, mais o checklist feito na visita. Alterar e excluir continuam só com quem confere.
drop policy if exists "checklist leitura" on public.docs;
drop policy if exists "checklist inclusao" on public.docs;
create policy "checklist leitura" on public.docs as restrictive for select to authenticated
  using (col <> 'checklists' or (select public.confere_checklist()) or public.pode_ver_checklist((select public.meu_acesso()), data)
    or (data ? 'visitaId' and data ->> 'porId' in (select public.minhas_pessoas())));
create policy "checklist inclusao" on public.docs as restrictive for insert to authenticated
  with check (col not in ('checklists', 'ckmodelos') or (select public.confere_checklist())
    or (col = 'ckmodelos' and (select public.altera_processos()))
    or (col = 'checklists' and public.checklist_de_visita(data, (select public.visitante()))));
commit;

-- Conferência: deve listar 4 regras.
select policyname from pg_policies where tablename = 'docs' and policyname like 'visitas%';

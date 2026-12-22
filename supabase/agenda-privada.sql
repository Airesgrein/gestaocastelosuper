-- Privacidade do planejamento diário (Agenda). Rode uma vez no SQL Editor do Supabase, depois de publicar o app novo (pode repetir sem problema).
--   agendas: atividades de trabalho. Leem e alteram a própria pessoa e os chefes acima dela (chefe, chefe do chefe...).
--   agpes:   atividades pessoais e o texto falado. Só a própria pessoa.
-- O id dos dois é <pessoa>_<AAAA-MM-DD>; a pessoa sai do id, para ninguém gravar em nome de outro.

-- Quem está logado e todos abaixo dele na hierarquia da Equipe.
create or replace function public.minha_equipe() returns setof text
language sql stable security definer set search_path = public as $$
  with recursive eq(id) as (
    select id from docs where col = 'people' and lower(data ->> 'login') = my_login()
    union
    select d.id from docs d join eq on d.col = 'people' and d.data ->> 'managerId' = eq.id
  )
  select id from eq;
$$;
-- Só quem está logado.
create or replace function public.minhas_pessoas() returns setof text
language sql stable security definer set search_path = public as $$
  select id from docs where col = 'people' and lower(data ->> 'login') = my_login();
$$;
revoke execute on function public.minha_equipe(), public.minhas_pessoas() from public, anon;
grant execute on function public.minha_equipe(), public.minhas_pessoas() to authenticated;

begin;
-- Agendas já gravadas: passa o texto falado e as atividades pessoais para "agpes".
-- As palavras são as mesmas do app (PES_RE e TRAB_RE em js/app.js): mude nos dois.
create function pg_temp.pessoal(i jsonb) returns boolean language sql immutable as $$
  select case when jsonb_typeof(i -> 'pes') = 'boolean' then (i ->> 'pes')::boolean else (
    select t ~ '\y(dormir|acordar|banho|caminhada|caminhar|corrida|academia|musculacao|pilates|natacao|futebol|familia|filh[oa]s?|espos[oa]|marido|namorad[oa]|igreja|missa|culto|orar|oracao|biblia|dentista|descansar|lazer|(para|pra) casa|em casa)\y|^(treinar?|treino|almoc(o|ar)|jantar|cafe da manha|tomar cafe|correr)( (n?[ao]s? )?(perna|braco|peito|costas)s?)?$'
       and t !~ '\y(lojas?|cd|setor(es)?|equipe|time|clientes?|fornecedor(es)?|reuniao|gerentes?|lider(es)?|colaborador(es)?|gondolas?|estoque|vendas?|entregas?|pedidos?)\y'
    from (select btrim(translate(lower(coalesce(i ->> 'txt', '')), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')) as t) x) end;
$$;
create function pg_temp.itens(d jsonb, p boolean) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(case when p then i || '{"pes": true}' else i end order by n) filter (where pg_temp.pessoal(i) = p), '[]')
  from jsonb_array_elements(case when jsonb_typeof(d -> 'items') = 'array' then d -> 'items' else '[]' end) with ordinality as e(i, n);
$$;
create temp table antigas on commit drop as
  select id, data from public.docs
  where col = 'agendas' and (coalesce(data ->> 'transcript', '') <> '' or jsonb_array_length(pg_temp.itens(data, true)) > 0)
  for update;
insert into public.docs as x (col, id, data)
  select 'agpes', id, jsonb_build_object('personId', data -> 'personId', 'date', data -> 'date', 'updatedAt', data -> 'updatedAt',
    'transcript', coalesce(data ->> 'transcript', ''), 'items', pg_temp.itens(data, true))
  from antigas
on conflict (col, id) do update set updated_at = now(), data = x.data || jsonb_build_object(
  'transcript', coalesce(nullif(x.data ->> 'transcript', ''), excluded.data ->> 'transcript'),
  'items', coalesce(x.data -> 'items', '[]') || coalesce((select jsonb_agg(n) from jsonb_array_elements(excluded.data -> 'items') n
    where not exists (select 1 from jsonb_array_elements(coalesce(x.data -> 'items', '[]')) v where v ->> 'id' = n ->> 'id')), '[]'));
update public.docs d set updated_at = now(), data = (d.data - 'transcript') || jsonb_build_object('items', pg_temp.itens(d.data, false))
  from antigas a where d.col = 'agendas' and d.id = a.id;
drop function pg_temp.itens(jsonb, boolean), pg_temp.pessoal(jsonb);

-- Regras "restrictive": somam-se às que já existem e só apertam estes dois tipos de registro.
drop policy if exists "agenda privada leitura" on public.docs;
drop policy if exists "agenda privada inclusao" on public.docs;
drop policy if exists "agenda privada alteracao" on public.docs;
drop policy if exists "agenda privada exclusao" on public.docs;
create policy "agenda privada leitura" on public.docs as restrictive for select to authenticated
  using (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end);
create policy "agenda privada inclusao" on public.docs as restrictive for insert to authenticated
  with check (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end);
create policy "agenda privada alteracao" on public.docs as restrictive for update to authenticated
  using (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end)
  with check (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end);
create policy "agenda privada exclusao" on public.docs as restrictive for delete to authenticated
  using (case col when 'agendas' then left(id, -11) in (select public.minha_equipe())
    when 'agpes' then left(id, -11) in (select public.minhas_pessoas()) else true end);
commit;

-- Conferência: deve listar 4 regras.
select policyname from pg_policies where tablename = 'docs' and policyname like 'agenda privada%';

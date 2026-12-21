-- Estrutura da empresa no Castelo Tarefas. Rode uma vez no SQL Editor do Supabase.
-- (Já inclui a regra do regra-setores.sql: não precisa rodar aquele.)

-- 1. Só a gerência (diretores, gerente geral e administradores) altera a Equipe e os Setores.
drop policy if exists "membros gravam" on public.docs;
drop policy if exists "membros alteram" on public.docs;
drop policy if exists "membros apagam" on public.docs;
create policy "membros gravam" on public.docs for insert to authenticated
  with check (public.is_member() and (col not in ('people', 'config') or public.is_manager()));
create policy "membros alteram" on public.docs for update to authenticated
  using (public.is_member() and (col not in ('people', 'config') or public.is_manager()))
  with check (public.is_member() and (col not in ('people', 'config') or public.is_manager()));
create policy "membros apagam" on public.docs for delete to authenticated
  using (public.is_member() and (col not in ('people', 'config') or public.is_manager()));

-- 2. Setores: rede (diretoria e escritório), supermercados e CD.
insert into public.docs (col, id, data) values ('config', 'setores', '{
  "rede": ["Comercial", "Administrativo", "Operacional"],
  "loja": ["Gerência", "Frente de caixa", "Reposição", "Açougue", "Padaria"],
  "cd":   ["Gerência", "Expedição", "CPD"]
}'::jsonb)
on conflict (col, id) do update set data = excluded.data, updated_at = now();

-- 3. Pessoas já cadastradas: "Operação" vira "Operacional" na rede e "Gerência" nas lojas e no CD.
update public.docs set data = jsonb_set(data, '{setor}', '"Operacional"')
 where col = 'people' and data->>'setor' = 'Operação' and coalesce(data->>'loja', '') in ('', 'Rede');
update public.docs set data = jsonb_set(data, '{setor}', '"Gerência"')
 where col = 'people' and data->>'setor' = 'Operação' and data->>'loja' in ('F01','F03','F05','F07','F09','F11');
update public.docs set data = data || '{"setor": "Operacional", "titulo": "CEO"}'::jsonb
 where col = 'people' and lower(data->>'login') = 'aires';

-- Conferência
select data->>'name' as nome, data->>'loja' as loja, data->>'setor' as setor from public.docs where col = 'people' order by 2, 3, 1;

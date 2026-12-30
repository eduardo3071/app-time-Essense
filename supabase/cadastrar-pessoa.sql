-- Como liberar uma pessoa no app (rode no SQL Editor do projeto app-mobile-Essense):
-- 1. Authentication › Users › "Add user" › e-mail e senha provisória (marque "Auto Confirm User").
-- 2. Troque o e-mail e os setores abaixo e rode.
--    Setores: locacao, financeiro, vendas, financiamento, recepcao, diretoria
with p as (
  insert into public.membros (user_id, nome)
  select id, 'Nome da pessoa' from auth.users where email = 'pessoa@essenseimoveis.com.br'
  on conflict (user_id) do update set nome = excluded.nome, ativo = true
  returning user_id
)
insert into public.membro_setores (user_id, setor_id)
select p.user_id, s from p, unnest(array['locacao', 'financeiro']) as s
on conflict do nothing;

-- Tirar alguém do app (sai de férias ou deixa a empresa): para de receber e de ver na hora.
-- update public.membros set ativo = false where user_id = (select id from auth.users where email = 'pessoa@essenseimoveis.com.br');

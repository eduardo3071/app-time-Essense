-- Banco do app da equipe (projeto Supabase "app-mobile-Essense").
-- Já aplicado no projeto. Guardado aqui para recriar o banco do zero, se preciso.

create table public.setores (id text primary key, nome text not null, ordem int not null default 0);
create table public.assunto_setor (assunto text primary key, setor_id text not null references public.setores(id) on update cascade);

-- Equipe: cada pessoa é uma conta do Supabase Auth, com um ou mais setores
create table public.membros (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  ativo boolean not null default true,
  admin boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.membro_setores (
  user_id uuid not null references public.membros(user_id) on delete cascade,
  setor_id text not null references public.setores(id) on update cascade on delete cascade,
  primary key (user_id, setor_id)
);

-- Celulares que recebem notificação (token do Expo Push)
create table public.dispositivos (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.membros(user_id) on delete cascade,
  expo_token text not null unique,
  plataforma text not null default '',
  atualizado_em timestamptz not null default now()
);
create index dispositivos_user_idx on public.dispositivos (user_id);

-- Atendimentos vindos do WhatsApp (um por pedido do n8n)
create table public.atendimentos (
  id bigint generated always as identity primary key,
  pedido_id bigint not null unique,
  setor_id text not null references public.setores(id) on update cascade,
  assunto text not null default '',
  cliente_nome text not null default '',
  cliente_telefone text not null default '',
  resumo text not null default '',
  resumo_ia text not null default '',
  urgente boolean not null default false,
  status text not null default 'aberto' check (status in ('aberto', 'em andamento', 'concluido')),
  assumido_por uuid references public.membros(user_id) on delete set null,
  assumido_nome text not null default '',
  assumido_em timestamptz,
  concluido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index atendimentos_setor_idx on public.atendimentos (setor_id, created_at desc);

create table public.notificacoes (
  id bigint generated always as identity primary key,
  atendimento_id bigint not null references public.atendimentos(id) on delete cascade,
  user_id uuid not null references public.membros(user_id) on delete cascade,
  ok boolean not null,
  erro text not null default '',
  enviado_em timestamptz not null default now()
);

-- Setores da pessoa logada (só se estiver ativa)
create or replace function public.meus_setores()
returns setof text language sql stable security definer set search_path = public as $$
  select ms.setor_id from membro_setores ms join membros m on m.user_id = ms.user_id
  where ms.user_id = auth.uid() and m.ativo
$$;
revoke execute on function public.meus_setores() from public, anon;
grant execute on function public.meus_setores() to authenticated;

-- Regras de acesso: o app só LÊ, e só do próprio setor. Tudo que grava passa pelo backend Kotlin.
alter table public.setores enable row level security;
alter table public.assunto_setor enable row level security;
alter table public.membros enable row level security;
alter table public.membro_setores enable row level security;
alter table public.dispositivos enable row level security;
alter table public.atendimentos enable row level security;
alter table public.notificacoes enable row level security;

create policy "setores: equipe le" on public.setores for select to authenticated using (true);
create policy "membros: le a si mesmo" on public.membros for select to authenticated using (user_id = auth.uid());
create policy "membro_setores: le os seus" on public.membro_setores for select to authenticated using (user_id = auth.uid());
create policy "atendimentos: so do meu setor" on public.atendimentos for select to authenticated
  using (setor_id in (select public.meus_setores()));

revoke all on all tables in schema public from anon;
revoke insert, update, delete on all tables in schema public from authenticated;
grant usage on schema public to authenticated, service_role;
grant select on public.setores, public.membros, public.membro_setores, public.atendimentos to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- A lista do app atualiza sozinha
alter publication supabase_realtime add table public.atendimentos;

-- Dados iniciais (sem nomes de pessoas)
insert into public.setores (id, nome, ordem) values
  ('locacao', 'Locação', 1), ('financeiro', 'Financeiro', 2), ('vendas', 'Vendas', 3),
  ('financiamento', 'Financiamento', 4), ('recepcao', 'Recepção', 5), ('diretoria', 'Coordenação', 6);
insert into public.assunto_setor (assunto, setor_id) values
  ('interesse', 'locacao'), ('manutencao', 'locacao'), ('rescisao', 'locacao'),
  ('boleto', 'financeiro'), ('vendas', 'vendas'), ('financiamento', 'financiamento'),
  ('atendimento', 'recepcao'), ('outro', 'recepcao');

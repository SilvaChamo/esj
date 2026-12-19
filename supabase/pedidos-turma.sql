-- Pedidos de quem se regista como estudante: só ficam ligados a um número
-- (e à turma) depois de a secretaria aprovar. Sem políticas RLS: só as rotas
-- do servidor (chave de serviço) lhes tocam.
create table if not exists pedidos_turma (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  numero_estudante text not null,
  nome text not null,
  curso text not null,
  regime text not null,
  ano int not null default 1,
  estado text not null default 'pendente' check (estado in ('pendente', 'recusado')),
  criado_em timestamptz not null default now()
);
alter table pedidos_turma enable row level security;

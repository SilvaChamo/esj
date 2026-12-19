-- Minutas electrónicas. Correr no servidor; pode correr-se mais de uma vez.
create table if not exists esj.pedidos_minuta (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null,
  dados jsonb not null,
  anexo text,
  estado text not null default 'Recebido' check (estado in ('Recebido', 'Aprovado', 'Recusado', 'Em correcção')),
  resposta text,
  criado_em timestamptz not null default now(),
  decidido_em timestamptz,
  decidido_por text
);
create index if not exists pedidos_minuta_user_idx on esj.pedidos_minuta (user_id);

-- Sem políticas de propósito: tem B.I. e dados pessoais, só /api/minutas (chave de serviço) lê e escreve.
alter table esj.pedidos_minuta enable row level security;
revoke all on esj.pedidos_minuta from anon, authenticated;
grant all on esj.pedidos_minuta to service_role;

-- Anexos num balde privado, também sem políticas.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('esj-minutas', 'esj-minutas', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

notify pgrst, 'reload schema';

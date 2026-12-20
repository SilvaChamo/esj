-- Anúncios e comunicados assinados pelo Director Pedagógico. Correr no servidor; pode correr-se mais de uma vez.
create table if not exists esj.documentos_direccao (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('anuncio', 'comunicado')),
  titulo text not null,
  texto text not null,
  estado text not null default 'por_assinar' check (estado in ('por_assinar', 'publicado')),
  criado_em timestamptz not null default now(),
  assinado_por text,
  assinado_em timestamptz,
  assinatura text,
  codigo text
);
-- A imagem da assinatura de cada Director
create table if not exists esj.assinaturas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  imagem text not null
);

-- Sem políticas de propósito: só /api/documentos-direccao (chave de serviço) lê e escreve.
alter table esj.documentos_direccao enable row level security;
alter table esj.assinaturas enable row level security;
revoke all on esj.documentos_direccao, esj.assinaturas from anon, authenticated;
grant all on esj.documentos_direccao, esj.assinaturas to service_role;

notify pgrst, 'reload schema';

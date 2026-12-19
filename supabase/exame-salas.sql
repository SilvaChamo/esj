-- ESJ — escola, júri e sala do exame de admissão de cada candidato
-- Colar no SQL Editor do Supabase e carregar Run.
create table if not exists exame_salas (
  protocolo text primary key,
  ano_lectivo text not null,
  nome text not null,
  curso text,
  regime text,
  escola text not null,
  juri text not null,
  sala text not null,
  updated_at timestamptz not null default now()
);

alter table exame_salas enable row level security;

-- Pauta pública (sem telefone, e-mail nem BI). Escrita só pela rota
-- /api/exame-salas, com a chave de serviço.
drop policy if exists "exame_salas_public_read" on exame_salas;
create policy "exame_salas_public_read" on exame_salas for select using (true);

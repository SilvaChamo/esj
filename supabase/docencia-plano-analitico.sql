-- ESJ — Adicionar campo de plano analítico às cadeiras de docência
-- Execute este script no SQL Editor do Supabase para adicionar o campo
-- https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

-- Adicionar coluna plano_analitico_url à tabela docencia_cadeiras
alter table docencia_cadeiras 
add column if not exists plano_analitico_url text;

-- Criar índice para busca por cadeira com plano analítico
create index if not exists docencia_cadeiras_plano_idx 
on docencia_cadeiras (curso, cadeira_codigo) 
where plano_analitico_url is not null;

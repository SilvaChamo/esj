-- ESJ — Adicionar campo tipo_pauta à tabela estudantes_notas
-- Execute este script no SQL Editor do Supabase para adicionar o campo
-- https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

-- Adicionar coluna tipo_pauta à tabela estudantes_notas
alter table estudantes_notas 
add column if not exists tipo_pauta text not null default 'frequencia';

-- Adicionar restrição para garantir que tipo_pauta seja um dos valores válidos
alter table estudantes_notas 
drop constraint if exists estudantes_notas_tipo_pauta_check;

alter table estudantes_notas 
add constraint estudantes_notas_tipo_pauta_check 
check (tipo_pauta in ('admissao', 'frequencia', 'semestral', 'exame_final'));

-- Criar índice para busca por tipo de pauta
create index if not exists estudantes_notas_tipo_pauta_idx 
on estudantes_notas (tipo_pauta);

-- Criar índice composto para busca por cadeira e tipo de pauta
create index if not exists estudantes_notas_cadeira_tipo_idx 
on estudantes_notas (curso, cadeira_codigo, tipo_pauta);

-- Turma (ano) e regime de cada material partilhado; vazio = para todos
alter table docencia_materiais add column if not exists regime text check (regime in ('diurno','pos-laboral'));
alter table docencia_materiais add column if not exists ano int check (ano between 1 and 4);

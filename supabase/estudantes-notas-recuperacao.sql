-- Tipos de avaliação da frequência: 3.º e 4.º teste e trabalho, e o tipo escolhido pelo docente
alter table esj.estudantes_notas
  add column if not exists teste3 numeric(4,1),
  add column if not exists trabalho3 numeric(4,1),
  add column if not exists teste4 numeric(4,1),
  add column if not exists trabalho4 numeric(4,1),
  add column if not exists avaliacao text check (avaliacao in ('basica','alargada','maxima','recuperacao'));
notify pgrst, 'reload schema';

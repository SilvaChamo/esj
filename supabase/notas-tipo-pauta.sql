-- Uma linha de notas por tipo de pauta (frequência, semestral, exame final)
alter table esj.estudantes_notas drop constraint if exists estudantes_notas_estudante_curso_cadeira_ano_key;
drop index if exists esj.estudantes_notas_estudante_curso_cadeira_ano_key;
create unique index if not exists estudantes_notas_estudante_curso_cadeira_ano_tipo_key
  on esj.estudantes_notas (estudante_id, curso, cadeira_codigo, ano_lectivo, tipo_pauta);
notify pgrst, 'reload schema';

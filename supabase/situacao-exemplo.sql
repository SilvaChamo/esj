-- Demonstração: 3 estudantes das listas de Jornalismo em cada estado (trancou, desistiu, falta defender, defendeu).
-- Os estados são inventados. Retirar: delete from esj.situacao_estudante where observacao = 'Registo de exemplo';
with lista as (
  select numero_estudante, nome, curso, regime, row_number() over (order by numero_estudante) as n
  from esj.turma_estudantes
  where curso = 'jornalismo' and candidatura_protocolo is null
)
insert into esj.situacao_estudante (numero_estudante, nome, curso, regime, regularizado, observacao, matricula_estado, defesa)
select numero_estudante, nome, curso, regime, n not between 1 and 6, 'Registo de exemplo',
  case when n <= 3 then 'trancado' when n <= 6 then 'desistiu' else 'activo' end,
  case when n between 7 and 9 then 'falta' when n between 10 and 12 then 'defendeu' end
from lista
where n <= 12
on conflict (numero_estudante) do nothing;

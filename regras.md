# Regras deste site (ESJ)

## Tamanhos de letra em componentes novos
| Elemento | Até 1365px | A partir de 1366px |
|---|---|---|
| Texto, células, botões, campos e etiquetas | 11px | 12px |
| Títulos das colunas | 11,5px | 13px |
| Títulos de bloco | 14px | 16px |
| Números em destaque e nome | 16px | 18px a 24px |

- Listas: numa linha, como no computador, com deslocamento horizontal no telemóvel; nunca encolhidas
- Separadores: no telemóvel passam a um selector

## Regime (Silva, 24/12/2026)

- Nunca escrever «Diurno» no que se vê: os regimes chamam-se «Laboral» e «Pós-laboral»
- Os valores guardados (`Diurno`, `diurno`) ficam como estão; o texto sai de `REGIME_LABEL` (`lib/admissao.ts`)

## Senhas e cargos (Silva, 24/12/2026)

- Todo o campo de senha tem o olho para mostrar e esconder: usar `components/CampoSenha.tsx`
- O selector de cargo só existe nas contas da Direcção; em cada nível a conta nasce com o cargo desse nível

## Pesquisa nas listas e popups de conta (Silva, 24/12/2026)

- A caixa de pesquisa por cima de uma lista tem a mesma margem em cima e em baixo (25px)
- Os separadores assentam na linha do cartão
- O popup da conta de docente segue o da conta de estudante (448px, centrado) e é o mesmo para criar e editar; as cadeiras escolhem-se das que já existem

## Tudo dentro do painel (Silva, 24/12/2026)

- Nenhuma página ou documento visitado a partir de um painel abre fora dele
- Portal do estudante: um só menu «Documentos», com os cartões das minutas e dos regulamentos

## Listas no computador e no telemóvel (Silva, 26/12/2026)

- No computador a lista cabe inteira na página, sem deslizar para o lado: reduzem-se os componentes (acções em ícone, menos margem, menos colunas)
- Só no telemóvel e tablet é que desliza na horizontal
- Os títulos das colunas têm o mesmo tamanho em todas as listas
- Sem separadores por cima não há cartão branco à volta da lista

## Menu de três pontos nas listas (Silva, 26/12/2026)

- As acções de uma linha abrem num menu pequeno junto aos três pontos, ao lado esquerdo deles, com letra normal que acompanha o ecrã (de 13px a 10px, como o texto da lista) e pouco espaço vertical (26px por opção); não é janela centrada
- Em toda a gestão, o título da barra de cima vai de 17px a 15px e o nome do painel de 10px a 9px, conforme o ecrã
- Nas listas de propinas, a letra e os títulos das colunas são 1px mais pequenos (os títulos continuam maiores do que o texto)

## Separadores (Silva, 26/12/2026)

- A letra dos títulos dos separadores acompanha o ecrã (de 12px a 10px), em todos os painéis

## Caixas de pesquisa (Silva, 26/12/2026)

- Todas as caixas de pesquisa têm o ícone da lupa; nas novas, usar a classe `campo-busca`

## Listas de estudantes por ano lectivo (Silva, 26/12/2026)

- A lista do ano em curso está no menu Ano lectivo, em primeiro. Os anos passados vêem-se em «Arquivo», no menu Estudante, numa só lista com os selectores Ano, Semestre, Situação e Propinas, sem separadores
- O botão de abrir a ficha nestas listas é a palavra «VER», sem ícone

## Pauta de admissão (Silva, 26/12/2026)

- Qualquer conta de docente preenche as duas disciplinas do exame, sem cadeira atribuída; a pauta é aprovada pela equipa

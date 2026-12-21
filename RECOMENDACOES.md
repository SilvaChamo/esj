# Recomendações e auditoria — ESJ (21/12/2026)

## 1. Regras do Silva que valem no ESJ

- Falar em português; fazer só o que ele pede; sem extras nem «melhorias» (regras 2, 11 e `.agents/AGENTS.md`).
- Trabalhar sempre no `main`, na pasta principal, uma só porta (regra 21). Nada de ramos ou cópias de trabalho.
- Git: sem commit sem ordem; `git add` só dos meus ficheiros; sem nome de IA em nada (regras 5 e 6).
- Campos de senha com o olho para mostrar e esconder (regra 10).
- Todo o texto, incluindo o placeholder, começa com maiúscula (regra 13).
- Nunca ponto final em título nem em descrição (regra 24).
- Selectores com padding à direita e seta própria (regra 26).
- Tabelas: uma linha por célula, deslocamento horizontal, linhas alternadas branco/tom suave (regras 16 e 27).
- Botões e campos na mesma linha com a mesma altura, os que o site já tem (regras 12 e 17).
- Tudo cabe a 320px sem deslocamento da página (regra 29); botões e títulos numa só linha (regra 28).
- Efeito vermelho `esj-btn-hover` só em botões de acção das páginas públicas; nunca nos painéis.
- Caminho completo: o que se cria fica ligado até ao fim (regra 18).
- Verificador de layout antes e depois de qualquer trabalho visual; sem capturas de ecrã enviadas.

## 2. Regras que NÃO se impõem ao ESJ

- Tamanhos de letra das regras 14, 15, 19 e 23 (título 24px, descrição 16px, colunas 15px…) são da VisualDesign. No ESJ valem os tamanhos que o site já tem (selectores 14px, listas 12px, Libre Baskerville).
- Mudar só o sítio que ele mandar; «em todos os lugares» pergunta-se quais (regra 30).

## 3. Auditoria do projecto (só leitura, nada foi alterado)

Feita por pesquisa no código; **não** medida no navegador (o verificador não foi corrido).

### Falta
1. **Olho nas senhas do estudante:** `components/EstudanteDashboard.tsx` (≈1541, 1554, 1568), 3 campos «Palavra-passe» sem o ícone. `app/entrar`, `app/redefinir-senha` e `RedesSociais` já o têm.
2. **`loading.tsx` em falta** (as outras páginas têm): `app/sobre`, `app/exames`, `app/estudantes`, `app/eventos` (e as 5 subpáginas), `app/investigacao/*` (5), `app/espacos-de-publicidade`, `app/redefinir-senha`, `app/docencia/partilhar`, `app/gestao/estudante/[numero]`, `app/biblioteca-virtual/[curso]/[slug]`.
3. **`metadata` em falta** (título/descrição da página): `app/page.tsx`, `entrar`, `redefinir-senha`, `inscricoes`, `minutas`, `regulamentos`, `cursos/[slug]`, `biblioteca-virtual/[curso]`. Nota: `inscricoes`, `minutas` e `regulamentos` só redireccionam.
4. **Placeholders em minúscula:** `ContasEstudantes.tsx:864` («o e-mail que o estudante usa mesmo»); exemplos de e-mail/URL (`docente@esj.ac.mz`, `https://…`) em `ContasDocentes`, `ContasAdministradores`, `Cadeiras`, `ContasEstudantes`, `EventosHubClient`, `NewsletterEnvio`, `DocenciaDashboard`, `GestaoDashboard`, `RedesSociais` (endereços técnicos; confirmar se contam).
5. **Zebra (linhas alternadas) não encontrada** nas tabelas `BaixarPdf`, `SituacaoEstudantes`, `NewsletterReport`; **sem deslocamento horizontal** em `BaixarPdf` e `NewsletterEnvio`.

### Desorganizado
1. **Ficheiros enormes:** `GestaoDashboard.tsx` (3039 linhas), `EstudanteDashboard.tsx` (2125), `DocenciaDashboard.tsx` (1300), `ContasDocentes` (1137), `ContasEstudantes` (1075), `Galeria` (1059), `Cadeiras` (1043). Difíceis de manter; dividir só se ele mandar.
2. **Diálogos do navegador** (`window.confirm`/`alert`) em `Galeria`, `Cadeiras`, `CalendarioEditor`, `AlbunsGaleria`, `EventosEsjGestao`, `FolhaAcademica`, `RichEditor`, `BaixarPdf`, `DocenciaDashboard`, `DocenciaPartilharClient`; sem janela própria como o resto do painel.
3. **Dois selectores próprios** (`components/Select.tsx` e `gestao/noticias/AdminSelect.tsx`) a fazer o mesmo.
4. **`TAREFAS-VOLTA.md`** na raiz: notas antigas da pauta de admissão, provavelmente desactualizadas.
5. **`public/`** com muitas imagens duplicadas (`Bg1.png/.webp/_opt/_q95/_lossless`, `Graduacao-ESJ*`, `esj-2026*`) e `.sql` soltos; **`scratch/`** e **`graphify-out/`** (sem commit) na raiz.
6. **Mapa do Graphify desactualizado** (feito a 12/11, commit `bb9f848f`); `graphify update .` não custa nada.

### Verificado e em ordem
- Rotas `/api/admin/*`, `redes-sociais` e `noticias/partilhar` exigem super-administrador; `documento` só aceita URLs do ESJ/Supabase.
- Nenhum `<select>` nativo solto (só os dois próprios); sem `esj-btn-hover` nos painéis; sem `console.log`.
- Tabelas dos painéis têm `overflow-x-auto` e linhas alternadas (excepto as listadas acima).

### Não verificado
- Medidas reais (alturas, 320px, 1280px, letras): precisa do verificador no navegador.
- Pontos finais em títulos/descrições: a pesquisa só viu `<h1-4>` numa linha; o resto fica por medir.
- Rodapé: não localizei onde é incluído; não tirei conclusões.

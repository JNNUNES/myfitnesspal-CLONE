# Arquitetura: diário alimentar IF-APP

Data: 2026-12-27. Situação: app ligado ao Supabase. As duas migrações foram aplicadas em 2026-12-29. Em 2026-12-30, no navegador, foram testados com conta real: login, cadastro inicial, busca, registrar, editar e excluir refeição, alimento próprio e peso. Faltam testar no celular, a criação de conta nova e a exclusão dos dados. A sugestão do personal (`20261230000000_sugestao_do_personal.sql`) foi aplicada em 2026-12-30 e testada no banco real com uma conta que é personal e aluna de si mesma; falta testar com duas contas diferentes.

## Tecnologia

| camada | escolha | motivo |
| --- | --- | --- |
| site, Android e iPhone | Expo SDK 58 + TypeScript, com Expo Router | um código para os três; a versão 59 ainda é beta |
| visual | StyleSheet lendo `replica/design/tokens.json` | uma única fonte de cores, sem biblioteca extra |
| banco e login | Supabase (Postgres + Auth), região São Paulo | gerenciado, com plano gratuito para o começo |
| servidor próprio | nenhum | o app fala com o Supabase; as regras ficam no banco |
| pagamentos, anúncios, análise de uso | nenhum | fora da primeira versão |

Testes no Android: Expo Go durante o desenvolvimento, depois um APK gerado pelo Expo Build.

## Banco

Em `supabase/migrations/20261227000000_inicial.sql`: 5 tabelas e 2 funções chamadas pelo app.

- `profiles`: dados para calcular a meta e o consentimento.
- `goals`: histórico de metas; mudar a meta hoje não altera dias passados.
- `foods`: base pública (TACO, mais 5 alimentos do USDA) e alimentos próprios.
- `diary_entries`: registros, com cópia dos nutrientes do momento.
- `weight_entries`: um peso por dia.
- `suggestion_items` (segunda migração de estrutura): sugestão do personal, item por item, com cópia dos nutrientes.

### Sugestão do personal

- O vínculo entre personal e aluno é do app de treinos (`public.trainer_students`, status `active`). O diário só lê, por funções, sem criar dependência que impeça o outro app de mudar as tabelas dele.
- Uma sugestão por aluno, igual todos os dias. O personal pode copiar a de outro aluno quando a de destino está vazia.
- O aluno registra um item ou a refeição toda; `diary_entries.suggestion_id` impede repetir o item no mesmo dia. Mudar ou apagar a sugestão não altera o diário.
- O personal vê só o nome e a meta de calorias do aluno. Diário e peso continuam privados.
- Se o vínculo termina, a sugestão some para os dois.
- Prescrever dieta é atividade de nutricionista: o app chama de "sugestão" e avisa nas duas telas. Precisa de revisão jurídica antes do lançamento.
- Limite: com dois personais ativos, o aluno vê as duas sugestões somadas.

Tudo fica no schema `diario`, porque o projeto do Supabase é dividido com outro app, que usa `public`. O schema precisa estar em "Exposed schemas" na Data API. A estrutura é aplicada pelo SQL Editor e os alimentos por importação de CSV, para não entrar no histórico de migrações do outro app.

Acesso: row level security em todas. Cada pessoa vê só os próprios dados, mais os alimentos públicos. Sem login não há acesso.

Mudanças em relação ao mapa inicial: a medida caseira virou dois campos em `foods` (dispensa a tabela FoodPortion), e os macros da meta são guardados em percentual.

## Operações

Todas exigem login, exceto as de autenticação.

| operação | faz | fluxo |
| --- | --- | --- |
| Auth: cadastro, login, redefinir senha, sair | conta por e-mail e senha, com confirmação de e-mail | F01 |
| upsert `profiles` | salva o perfil e o consentimento | F01 |
| upsert `goals` | salva a meta a partir de hoje | F01 |
| select `goals` com `starts_on <= dia`, a mais recente | meta do dia | F02 |
| select `diary_entries` por dia | diário | F02, F03 |
| rpc `search_foods(query)` | busca sem diferenciar acentos | F02 |
| insert, update, delete `foods` | alimentos próprios | F02 |
| insert `diary_entries` (id gerado no app) | registra; o banco copia os nutrientes | F02 |
| update, delete `diary_entries` | corrige quantidade, refeição ou dia | F03 |
| upsert, select, delete `weight_entries` | peso | F04 |
| select, insert, update, delete `suggestion_items` | o personal monta a sugestão do aluno | F06 |
| rpc `my_students()`, `copy_suggestion(de, para)` | lista os alunos ativos; copia uma sugestão | F06 |
| insert `diary_entries` com `suggestion_id` | o aluno registra o que seguiu | F06 |
| rpc `delete_account()` | apaga todos os dados do diário; o login fica, pois serve ao outro app | F05 |

## Cálculo da meta

1. Gasto em repouso (Mifflin-St Jeor): `10 × peso + 6,25 × altura − 5 × idade`, mais 5 (homem) ou menos 161 (mulher).
2. Fator de atividade: sedentário 1,2; leve 1,375; moderado 1,55; alto 1,725.
3. Objetivo: perder −500 kcal; manter 0; ganhar +300 kcal.
4. Mínimo: 1.200 kcal (mulher) e 1.500 kcal (homem). O banco recusa qualquer meta abaixo de 1.200.
5. Macros iniciais: 50% carboidrato, 20% proteína, 30% gordura, ajustáveis.

Os itens 3 a 5 são padrões iniciais e devem ser revisados por nutricionista antes do lançamento. O app avisa que a sugestão não substitui acompanhamento profissional e não se aplica a gestantes, lactantes ou pessoas com condições de saúde.

## Pontos de atenção

- **Datas:** diário e peso usam a data local do aparelho, não um horário em UTC. Registrar às 23h não pode cair no dia seguinte.
- **Toque duplo:** o app gera o `id` do registro; o segundo envio é recusado pelo banco.
- **LGPD:** dados de saúde são sensíveis. Consentimento específico no cadastro, exclusão dos dados pelo app (apagar também o login exige um projeto separado, antes do lançamento), nenhum dado pessoal em logs ou URLs. O texto jurídico precisa de revisão profissional.
- **E-mail:** o envio padrão do Supabase só entrega para membros da organização, e o link de confirmação abre o endereço do outro app. Um serviço próprio é necessário antes do lançamento.
- **Pausa do plano gratuito:** o projeto pausa após uma semana com pouco uso.
- **TACO:** confirmar com a Unicamp o uso comercial e exibir o crédito em S14.
- **Busca:** varre a tabela inteira. Serve para a TACO e alimentos próprios; precisa de índice antes do Open Food Facts.

## Ordem de construção

1. **Ciclo principal, simples (pronto):** S02, S03, S05, S06, S07, S08, S09. Criar conta, definir meta, registrar um alimento e ver o saldo do dia.
2. **Restante da primeira versão:** S10 a S14 prontas; S01 ficou junto de S03. Falta S04 (recuperar senha), que depende do Supabase.
3. **Teste com poucas pessoas:** APK no Android e site.
4. **Depois:** leitor de código de barras com Open Food Facts em base separada.

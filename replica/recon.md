# Mapa do produto: diário alimentar (site, Android e iPhone)

Referência de categoria: MyFitnessPal
Escopo: primeira versão, só o ciclo principal
Para: produto próprio, com lançamento ao público
Data: 2026-12-27

## Regras

- Reproduzimos funções e padrões de uso. Código, textos, imagens, ícones, nome e marca são próprios.
- Os termos de serviço do MyFitnessPal restringem o uso do conteúdo deles no desenvolvimento de outros produtos e a coleta automatizada. Por isso: não usar conta no app deles, não coletar dados nem guardar capturas de tela.
- As telas abaixo são projeto nosso. Não foram observadas dentro do app de referência.

## Fontes

| # | fonte | URL | uso |
| --- | --- | --- | --- |
| 1 | Ficha na Google Play | https://play.google.com/store/apps/details?id=com.myfitnesspal.android | lista pública de recursos |
| 2 | Comparação de planos | https://support.myfitnesspal.com/hc/en-us/articles/34889191368077 | o que é gratuito e o que é pago |
| 3 | Decisões do dono do produto | conversa de 2026-12-27 | escopo e prioridades |

## Ciclo principal

A pessoa registra o que comeu e vê na hora quanto falta para a meta do dia.

## Telas

Estados comuns a todas: carregando, erro com nova tentativa, sem conexão.

| ID | tela | como chega | objetivo | componentes | estados próprios |
| --- | --- | --- | --- | --- | --- |
| S01 | Boas-vindas | abertura sem login | explicar e levar ao cadastro | botões | - |
| S02 | Criar conta | S01 | cadastro | campos, botão | dado inválido, conta já existe |
| S03 | Entrar | S01 | login | campos, botão | senha incorreta |
| S04 | Recuperar senha | S03 | redefinir acesso | campo, botão | e-mail enviado |
| S05 | Perfil inicial | após S02 | coletar dados para a meta | passos, seletor | dado fora do limite |
| S06 | Sua meta | S05, S13 | ver e ajustar calorias e macros | campos, barra de macros | macros não somam 100% |
| S07 | Diário | aba principal | resumo e refeições do dia | resumo, seletor de data, cartão de refeição | dia vazio, meta ultrapassada |
| S08 | Buscar alimento | S07 | achar o alimento | busca, lista, recentes | sem resultado, sem recentes |
| S09 | Porção | S08, S07 | definir quantidade e salvar | campo, seletor de medida, nutrientes | editar, excluir |
| S10 | Criar alimento | S08 | cadastrar alimento próprio | formulário | dado inválido |
| S11 | Progresso | aba | acompanhar o peso | gráfico, lista | sem registros, só um registro |
| S12 | Registrar peso | S11 | salvar o peso do dia | campo, data | já existe registro no dia |
| S13 | Conta | aba | meta, dados, sair, excluir conta | lista, confirmação | confirmar exclusão |
| S14 | Termos, privacidade e fontes | S01, S13 | informações legais e crédito das fontes | texto | - |

## Fluxos

```
F01 Começar a usar
    S01 -> S02 -> S05 -> S06 -> S07
    casos: abandonou no meio, menor de idade, meta abaixo do mínimo

F02 Registrar um alimento
    S07 -> S08 -> S09 -> S07
    alvo: até 4 toques a partir do diário, sem contar a digitação
    casos: sem resultado (vai para S10), quantidade zero, toque duplo em salvar

F03 Corrigir um registro
    S07 -> S09 -> S07
    casos: excluir com opção de desfazer, dia anterior

F04 Registrar o peso
    S11 -> S12 -> S11
    casos: dois registros no mesmo dia, valor fora do comum

F05 Excluir a conta
    S13 -> confirmação -> S01
    casos: sem conexão durante a exclusão
```

## Componentes

| componente | variantes | estados | telas |
| --- | --- | --- | --- |
| Botão | primário, secundário, discreto, perigo | padrão, foco, pressionado, desativado, carregando | todas |
| Campo | texto, número, senha, busca | padrão, foco, erro, desativado | S02 a S06, S08 a S10, S12 |
| Resumo do dia | - | abaixo da meta, na meta, acima da meta | S07 |
| Barra de macro | carboidrato, proteína, gordura | parcial, completa, acima | S06, S07, S09 |
| Cartão de refeição | café, almoço, jantar, lanches | vazio, preenchido | S07 |
| Item de alimento | resultado, registro | padrão, pressionado | S07, S08 |
| Gráfico de peso | - | vazio, um ponto, vários | S11 |
| Navegação | barra inferior (celular), lateral (site) | ativa, inativa | S07, S11, S13 |
| Aviso | sucesso, erro, desfazer | - | todas |

## Modelo de dados inferido

```
Profile      user_id, birth_date, sex, height_cm, activity_level, objective
             origem: S05                                  confiança: alta
Goal         user_id, starts_on, kcal, carbs_g, protein_g, fat_g
             origem: S06; histórico para não mudar dias passados   confiança: alta
Food         id, owner_id (vazio = base pública), source, name,
             kcal, carbs_g, protein_g, fat_g (por 100 g)
             origem: S08, S10                             confiança: alta
FoodPortion  id, food_id, label, grams
             origem: S09                                  confiança: média
DiaryEntry   id, user_id, date, meal, food_id, grams,
             kcal, carbs_g, protein_g, fat_g (copiados no registro)
             origem: S07, S09; a cópia preserva o histórico se o alimento mudar   confiança: alta
WeightEntry  user_id, date, weight_kg (um por dia)
             origem: S11, S12                             confiança: alta
```

Relações: User 1-1 Profile, User 1-n Goal, User 1-n DiaryEntry, User 1-n WeightEntry, Food 1-n FoodPortion, Food 1-n DiaryEntry.

## Matriz de recursos

Em `features.csv`. "must" é a primeira versão; "should" vem logo depois; "could" fica para mais tarde; "skip" não será feito.

## Fora do alcance

- Base de alimentos, comunidade, receitas e conteúdo editorial do MyFitnessPal.
- Parcerias e integrações comerciais deles.

## Tamanho

14 telas, 5 fluxos, 6 entidades. Tamanho M.
Partes difíceis: qualidade da base de alimentos, busca em português (acentos e nomes regionais) e proteção de dados de saúde (LGPD).

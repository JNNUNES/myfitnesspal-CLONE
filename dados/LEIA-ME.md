# Dados de alimentos

`npm run alimentos` junta estes arquivos e gera `src/data/foods.json` e `supabase/migrations/20261227000100_alimentos.sql`. Edite aqui, nunca nos gerados.

| Arquivo | Origem | Uso |
|---|---|---|
| `taco_composicao.csv` | TACO, 4ª edição (NEPA/Unicamp), transcrita em [brolesi/taco](https://github.com/brolesi/taco), commit 927bba1, licença MIT em `LICENSE-taco-csv` | nutrientes por 100 g |
| `complemento.csv`, linhas `usda` | [USDA FoodData Central](https://fdc.nal.usda.gov), SR Legacy, domínio público (CC0); `source_ref` é o FDC ID | leites, macarrão cozido e tilápia, ausentes ou sem valores na TACO |
| `complemento.csv`, medidas | POF 2008-2009 (IBGE), tabela de medidas caseiras, escolhidas uma a uma | medida sugerida |
| `complemento.csv`, `search_terms` e `popular` | escolha nossa | outros nomes e destaque na busca |

Regras:

- Valor ausente deixa o alimento de fora, nunca vira zero. Ficam de fora os números 450, 457, 458, 472, 516, 517 e 591.
- Exceção: nos 8 óleos puros, carboidrato e proteína em branco valem 0.
- "Traço" vale 0. As calorias são as publicadas, sem recálculo.

Pendente antes do lançamento: a licença MIT cobre a transcrição; confirmar com o NEPA/Unicamp o uso comercial da TACO.

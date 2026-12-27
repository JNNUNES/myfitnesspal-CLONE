import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import foods from '../src/data/foods.json' with { type: 'json' };
import { build } from '../scripts/gerar-alimentos.ts';
import { searchFoods } from '../src/lib/search.ts';

const byId = (id: string) => foods.find((f) => f.id === id);

test('os arquivos gerados estão em dia com os dados de origem', () => {
  const { json, sql } = build();
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  assert.equal(read('../src/data/foods.json'), json);
  assert.equal(read('../supabase/migrations/20261227000100_alimentos.sql'), sql);
});

test('valor ausente na TACO deixa o alimento de fora, exceto nos óleos puros', () => {
  assert.equal(foods.filter((f) => f.id.startsWith('taco-')).length, 590);
  for (const ref of [450, 457, 458, 472, 516, 517, 591]) assert.equal(byId(`taco-${ref}`), undefined);
  const oil = byId('taco-260')!;
  assert.deepEqual([oil.kcal_100g, oil.carbs_100g, oil.protein_100g, oil.fat_100g], [884, 0, 0, 100]);
});

test('os valores conferem com a tabela publicada', () => {
  const rice = byId('taco-3')!;
  assert.deepEqual([rice.kcal_100g, rice.carbs_100g, rice.protein_100g, rice.fat_100g].map(Math.round), [128, 28, 3, 0]);
});

test('os alimentos do dia a dia aparecem em primeiro', () => {
  const expected: Record<string, string> = {
    'arroz': 'Arroz, tipo 1, cozido',
    'arroz branco': 'Arroz, tipo 1, cozido',
    'feijão carioca': 'Feijão, carioca, cozido',
    'peito de frango': 'Frango, peito, sem pele, grelhado',
    'pão': 'Pão, trigo, francês',
    'banana': 'Banana, prata, crua',
    'ovos': 'Ovo, de galinha, inteiro, cozido',
    'café': 'Café, infusão 10%',
    'leite': 'Leite de vaca, integral',
    'carne moída': 'Carne, bovina, acém, moído, cozido',
    'macarrão': 'Macarrão, cozido',
    'espaguete': 'Macarrão, cozido',
    'azeite': 'Azeite, de oliva, extra virgem',
    'muçarela': 'Queijo, mozarela',
    'mussarela': 'Queijo, mozarela',
    'macaxeira': 'Mandioca, cozida',
    'aipim': 'Mandioca, cozida',
    'maçã': 'Maçã, Fuji, com casca, crua',
    'tilápia': 'Tilápia, assada',
    'linguiça': 'Linguiça, porco, grelhada',
    'água de coco': 'Coco, água de',
    'suco de laranja': 'Laranja, pêra, suco',
  };
  const got = Object.fromEntries(Object.keys(expected).map((q) => [q, searchFoods(foods, q)[0]?.name]));
  assert.deepEqual(got, expected);
});

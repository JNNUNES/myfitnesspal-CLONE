import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchFoods } from '../src/lib/search.ts';

const food = (name: string, search_terms: string | null = null, popular = false) => ({ name, search_terms, popular });
const FOODS = [
  food('Arroz, tipo 1, cru', 'branco'),
  food('Arroz, tipo 1, cozido', 'branco', true),
  food('Bolinho de arroz'),
  food('Castanha-de-caju, torrada'),
  food('Coco, água de'),
  food('Feijão, roxo, cru'),
  food('Feijão, roxo, cozido'),
  food('Mandioca, cozida', 'aipim macaxeira'),
  food('Ovo, de galinha, cozido'),
];
const names = (query: string) => searchFoods(FOODS, query).map((f) => f.name);

test('ignora acentos, maiúsculas, pontuação e ordem das palavras', () => {
  assert.deepEqual(names('  cozido FEIJAO '), ['Feijão, roxo, cozido']);
  assert.deepEqual(names('castanha de caju'), ['Castanha-de-caju, torrada']);
});

test('acha por outros nomes do mesmo alimento', () => {
  assert.deepEqual(names('macaxeira'), ['Mandioca, cozida']);
  assert.deepEqual(names('arroz branco'), ['Arroz, tipo 1, cozido', 'Arroz, tipo 1, cru']);
});

test('ignora "de", "da" e "do" e aceita plural com s', () => {
  assert.deepEqual(names('água do coco'), ['Coco, água de']);
  assert.deepEqual(names('ovos'), ['Ovo, de galinha, cozido']);
});

test('casa só com o começo das palavras', () => {
  assert.deepEqual(names('fei'), ['Feijão, roxo, cozido', 'Feijão, roxo, cru']);
  assert.deepEqual(names('ijao'), []);
});

test('mostra primeiro o que começa pelo termo, depois o comum e o pronto', () => {
  assert.deepEqual(names('arroz'), ['Arroz, tipo 1, cozido', 'Arroz, tipo 1, cru', 'Bolinho de arroz']);
  assert.deepEqual(names('feijão'), ['Feijão, roxo, cozido', 'Feijão, roxo, cru']);
});

test('palavra inteira vem antes de palavra que só começa igual', () => {
  const foods = [food('Macarrão, cozido', null, true), food('Maçã, Fuji, com casca, crua')];
  assert.equal(searchFoods(foods, 'maçã')[0].name, 'Maçã, Fuji, com casca, crua');
});

test('texto sem palavra útil não devolve a lista inteira', () => {
  for (const query of ['', 'de', '%', '(']) assert.deepEqual(names(query), [], query);
});

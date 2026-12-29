import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isUnusual, weightChart } from '../src/lib/weight.ts';

const w = (entry_date: string, weight_kg: number) => ({ entry_date, weight_kg });

test('o gráfico respeita o intervalo entre as datas e põe o maior peso em cima', () => {
  const { points } = weightChart([w('2026-12-01', 80), w('2026-12-02', 79), w('2026-12-11', 78)]);
  assert.deepEqual(points.map((p) => p.x), [0, 0.1, 1]);
  assert.ok(points[0].y < points[1].y && points[1].y < points[2].y);
});

test('a escala usa números redondos que cobrem todos os pesos', () => {
  const { ticks, points } = weightChart([w('2026-12-01', 71.3), w('2026-12-08', 74.8)]);
  assert.deepEqual(ticks.map((t) => t.kg), [71, 72, 73, 74, 75]);
  assert.deepEqual([ticks[0].y, ticks.at(-1)!.y], [1, 0]);
  assert.ok(points.every((p) => p.y >= 0 && p.y <= 1));
});

test('um só peso, ou pesos iguais, não quebram a escala', () => {
  assert.deepEqual(weightChart([w('2026-12-01', 70)]).points, [{ x: 0.5, y: 0.5 }]);
  const same = weightChart([w('2026-12-01', 70), w('2026-12-02', 70)]);
  assert.deepEqual(same.points, [{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }]);
});

test('a escala tem no máximo 6 linhas em qualquer faixa de peso', () => {
  for (const top of [70.1, 72, 78, 95, 130, 400]) {
    const { ticks } = weightChart([w('2026-12-01', 70), w('2026-12-02', top)]);
    assert.ok(ticks.length >= 2 && ticks.length <= 6, `${top}: ${ticks.length}`);
  }
});

test('estranha um peso muito diferente do registro mais próximo', () => {
  const weights = [w('2025-01-01', 90), w('2026-12-20', 72.5)];
  assert.equal(isUnusual(weights, w('2026-12-27', 27.5)), true);
  assert.equal(isUnusual(weights, w('2026-12-27', 71)), false);
  assert.equal(isUnusual(weights, w('2025-01-02', 89)), false);
  assert.equal(isUnusual([], w('2026-12-27', 71)), false);
  // Corrigir o próprio registro errado não é estranho
  assert.equal(isUnusual([w('2026-12-27', 27.5)], w('2026-12-27', 72.5)), false);
});

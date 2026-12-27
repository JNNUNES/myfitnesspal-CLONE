import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageOn, macroGrams, suggestGoal, type Body } from '../src/lib/goal.ts';

const TODAY = '2026-12-27';
const man: Body = { sex: 'male', birthDate: '1996-06-01', heightCm: 180, weightKg: 80, activity: 'moderate', objective: 'maintain' };
const woman: Body = { sex: 'female', birthDate: '1990-01-01', heightCm: 165, weightKg: 70, activity: 'light', objective: 'lose' };

test('a idade só aumenta no dia do aniversário', () => {
  assert.equal(ageOn('2008-12-28', TODAY), 17);
  assert.equal(ageOn('2008-12-27', TODAY), 18);
});

test('sugere a manutenção pela fórmula de Mifflin-St Jeor', () => {
  assert.deepEqual(suggestGoal(man, TODAY), { kcal: 2760, notice: null });
});

test('perder peso reduz 500 kcal e ganhar acrescenta 300', () => {
  assert.equal(suggestGoal(woman, TODAY).kcal, 1410);
  assert.equal(suggestGoal({ ...man, objective: 'gain' }, TODAY).kcal, 3060);
});

test('nunca sugere abaixo do mínimo e avisa quando ele é aplicado', () => {
  const small = { birthDate: '1966-01-01', heightCm: 150, weightKg: 45, activity: 'sedentary', objective: 'lose' } as const;
  assert.deepEqual(suggestGoal({ ...small, sex: 'female' }, TODAY), { kcal: 1200, notice: 'minimum' });
  assert.deepEqual(suggestGoal({ ...small, sex: 'male' }, TODAY), { kcal: 1500, notice: 'minimum' });
});

test('não sugere déficit para quem está abaixo do peso', () => {
  const thin: Body = { ...woman, weightKg: 48 }; // IMC 17,6
  assert.deepEqual(suggestGoal(thin, TODAY), {
    kcal: suggestGoal({ ...thin, objective: 'maintain' }, TODAY).kcal,
    notice: 'underweight',
  });
});

test('converte percentuais de macros em gramas', () => {
  assert.deepEqual(macroGrams({ kcal: 2000, carbs_pct: 50, protein_pct: 20, fat_pct: 30 }), { carbs: 250, protein: 100, fat: 67 });
});

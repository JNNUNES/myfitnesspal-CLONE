import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errorMessage } from '../src/lib/errors.ts';
import { readFood, readGoal, readProfile, readWeight, type FoodForm, type ProfileForm } from '../src/lib/forms.ts';

const TODAY = '2026-12-27';
const filled: ProfileForm = {
  birthDate: '01/01/1990', sex: 'female', height: '165', weight: '70,5',
  activity: 'light', objective: 'lose', consent: true,
};

test('perfil preenchido vira medidas prontas para o cálculo', () => {
  assert.deepEqual(readProfile(filled, TODAY), {
    ok: true,
    body: { birthDate: '1990-01-01', sex: 'female', heightCm: 165, weightKg: 70.5, activity: 'light', objective: 'lose' },
  });
});

const errorsOf = (change: Partial<ProfileForm>) => {
  const result = readProfile({ ...filled, ...change }, TODAY);
  return result.ok ? [] : Object.keys(result.errors);
};

test('perfil aponta cada campo que falta', () => {
  const empty: ProfileForm = { birthDate: '', sex: null, height: '', weight: '', activity: null, objective: null, consent: false };
  assert.deepEqual(errorsOf(empty), ['birthDate', 'sex', 'height', 'weight', 'activity', 'objective', 'consent']);
});

test('perfil recusa menor de 18, medidas fora do limite e altura em metros', () => {
  assert.deepEqual(errorsOf({ birthDate: '28/12/2008' }), ['birthDate']);
  assert.deepEqual(errorsOf({ birthDate: '01/01/1900' }), ['birthDate']);
  assert.deepEqual(errorsOf({ height: '1,65' }), ['height']);
  assert.deepEqual(errorsOf({ height: '165,5' }), ['height']);
  assert.deepEqual(errorsOf({ weight: '401' }), ['weight']);
});

const goal = { kcal: '2000', carbs: '50', protein: '20', fat: '30' };

test('meta válida é aceita', () => {
  assert.deepEqual(readGoal(goal, 'male'), {
    ok: true, goal: { kcal: 2000, carbs_pct: 50, protein_pct: 20, fat_pct: 30 },
  });
});

test('meta recusa valor abaixo do mínimo do sexo informado', () => {
  assert.equal(readGoal({ ...goal, kcal: '1400' }, 'female').ok, true);
  assert.equal(readGoal({ ...goal, kcal: '1400' }, 'male').ok, false);
  assert.equal(readGoal({ ...goal, kcal: '10001' }, 'male').ok, false);
});

test('meta recusa macros que não somam 100 ou não são inteiros', () => {
  assert.equal(readGoal({ ...goal, fat: '20' }, 'male').ok, false);
  assert.equal(readGoal({ ...goal, carbs: '49,5', fat: '30,5' }, 'male').ok, false);
});

const food: FoodForm = { name: ' Bolo da vó ', kcal: '320,5', carbs: '50', protein: '6', fat: '11', portionLabel: '1 fatia', portionGrams: '60' };

test('alimento próprio válido é aceito, com ou sem medida', () => {
  const nutrients = { name: 'Bolo da vó', kcal_100g: 320.5, carbs_100g: 50, protein_100g: 6, fat_100g: 11 };
  assert.deepEqual(readFood(food), { ok: true, food: { ...nutrients, portion_label: '1 fatia', portion_grams: 60 } });
  assert.deepEqual(readFood({ ...food, portionLabel: ' ', portionGrams: '' }), {
    ok: true, food: { ...nutrients, portion_label: null, portion_grams: null },
  });
});

const foodErrors = (change: Partial<FoodForm>) => {
  const result = readFood({ ...food, ...change });
  return result.ok ? [] : Object.keys(result.errors);
};

test('alimento próprio aponta o que falta ou passa do limite', () => {
  assert.deepEqual(foodErrors({ name: ' ', kcal: '', carbs: 'x', protein: '101', fat: '-1' }), ['name', 'kcal', 'carbs', 'protein', 'fat']);
  assert.deepEqual(foodErrors({ kcal: '911' }), ['kcal']);
  assert.deepEqual(foodErrors({ kcal: '0', carbs: '0', protein: '0', fat: '0' }), []);
  assert.deepEqual(foodErrors({ portionGrams: '' }), ['portionGrams']);
  assert.deepEqual(foodErrors({ portionLabel: '' }), ['portionLabel']);
  assert.deepEqual(foodErrors({ portionGrams: '0' }), ['portionGrams']);
});

test('alimento próprio não pode ter mais de 100 g de nutrientes, com folga para o arredondamento do rótulo', () => {
  assert.deepEqual(foodErrors({ carbs: '70', protein: '20', fat: '20' }), ['total']);
  assert.deepEqual(foodErrors({ carbs: '80', protein: '10', fat: '11' }), []);
});

test('peso válido é aceito; data futura e peso impossível não', () => {
  assert.deepEqual(readWeight({ date: '27/12/2026', weight: '72,55' }, TODAY), {
    ok: true, weight: { entry_date: '2026-12-27', weight_kg: 72.55 },
  });
  const errors = (date: string, weight: string) => {
    const result = readWeight({ date, weight }, TODAY);
    return result.ok ? [] : Object.keys(result.errors);
  };
  assert.deepEqual(errors('28/12/2026', '72'), ['date']);
  assert.deepEqual(errors('31/02/2026', '7,2'), ['date', 'weight']);
});

test('erros técnicos viram mensagens claras', () => {
  assert.match(errorMessage({ code: 'invalid_credentials' }), /E-mail ou senha/);
  assert.match(errorMessage({ code: 'email_address_not_authorized' }), /autorizados/);
  assert.match(errorMessage({ code: 'email_not_confirmed' }), /Confirme seu e-mail/);
  assert.match(errorMessage({ name: 'AuthRetryableFetchError', message: '' }), /conexão/);
  assert.match(errorMessage(new TypeError('Failed to fetch')), /conexão/);
  assert.match(errorMessage({ message: 'TypeError: Network request failed' }), /conexão/);
  const unknown = errorMessage(new Error('relation "x" does not exist'));
  assert.ok(!unknown.includes('relation'));
});

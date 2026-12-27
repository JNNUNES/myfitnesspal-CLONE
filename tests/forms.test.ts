import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errorMessage } from '../src/lib/errors.ts';
import { readGoal, readProfile, type ProfileForm } from '../src/lib/forms.ts';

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

test('erros técnicos viram mensagens claras', () => {
  assert.match(errorMessage({ code: 'invalid_credentials' }), /E-mail ou senha/);
  assert.match(errorMessage({ code: 'email_not_confirmed' }), /Confirme seu e-mail/);
  assert.match(errorMessage({ name: 'AuthRetryableFetchError', message: '' }), /conexão/);
  assert.match(errorMessage(new TypeError('Failed to fetch')), /conexão/);
  assert.match(errorMessage({ message: 'TypeError: Network request failed' }), /conexão/);
  const unknown = errorMessage(new Error('relation "x" does not exist'));
  assert.ok(!unknown.includes('relation'));
});

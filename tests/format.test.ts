import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, dayLabel, parseBirthDate, parseNumber, toLocalDate } from '../src/lib/format.ts';

test('usa o dia local mesmo perto da meia-noite', () => {
  assert.equal(toLocalDate(new Date(2026, 11, 27, 23, 59)), '2026-12-27');
  assert.equal(toLocalDate(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
});

test('avança e volta dias na virada do ano', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
});

test('descreve o dia em relação a hoje', () => {
  assert.equal(dayLabel('2026-12-27', '2026-12-27'), 'Hoje');
  assert.equal(dayLabel('2026-12-26', '2026-12-27'), 'Ontem');
  assert.equal(dayLabel('2026-12-28', '2026-12-27'), 'Amanhã');
  assert.equal(dayLabel('2026-12-20', '2026-12-27'), '20/12/2026');
});

test('lê números com vírgula e recusa texto', () => {
  assert.equal(parseNumber('72,5'), 72.5);
  assert.equal(parseNumber(' 80 '), 80);
  for (const bad of ['', 'abc', '1,2,3', '-5', '1e3']) assert.equal(parseNumber(bad), null, bad);
});

test('lê data de nascimento brasileira e recusa datas impossíveis', () => {
  assert.equal(parseBirthDate('05/02/1990'), '1990-02-05');
  for (const bad of ['31/02/1990', '1990-02-05', '5/2/90', '']) assert.equal(parseBirthDate(bad), null, bad);
});

import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { data } from '../data';
import type { Meal, Nutrients100g } from '../data/types';
import { nutrientsFor } from '../lib/diary';
import { errorMessage } from '../lib/errors';
import { MAX_GRAMS } from '../lib/forms';
import { formatNumber, inputNumber, parseNumber, today } from '../lib/format';
import { isMeal, MEALS } from '../labels';
import { useLoad } from '../useLoad';
import { Button, Card, Choice, DeleteButton, Field, FieldError, LoadError, Loading, Screen, T } from '../ui/components';
import { space } from '../ui/theme';

type Item = Nutrients100g & { name: string; grams: number; meal: Meal; own: boolean; portion: { label: string; grams: number } | null };

export default function Portion() {
  // Com student, a tela monta a sugestão do aluno em vez de registrar no diário
  const { entryId, itemId, foodId, day, student, meal } = useLocalSearchParams<{
    entryId?: string;
    itemId?: string;
    foodId?: string;
    day?: string;
    student?: string;
    meal?: string;
  }>();
  const { value, error, reload } = useLoad(async (): Promise<Item> => {
    if (entryId || itemId) {
      const entry = await (itemId ? data.getSuggested(itemId) : data.getEntry(entryId!));
      return { ...entry, name: entry.food_name, own: false, portion: null };
    }
    const food = await data.getFood(foodId ?? '');
    const portion = food.portion_label && food.portion_grams ? { label: food.portion_label, grams: food.portion_grams } : null;
    return { ...food, grams: portion?.grams ?? 100, meal: isMeal(meal) ? meal : 'snack', own: food.source === 'user', portion };
  }, [entryId, itemId, foodId, meal]);

  if (error) return <LoadError message={errorMessage(error)} onRetry={reload} />;
  if (!value) return <Loading />;
  // A chave recomeça o formulário se a medida mudar ao editar o alimento
  return <PortionForm key={JSON.stringify(value.portion)} item={value} savedId={itemId ?? entryId} foodId={foodId} day={day ?? today()} student={student} />;
}

function PortionForm({ item, savedId, foodId, day, student }: { item: Item; savedId?: string; foodId?: string; day: string; student?: string }) {
  const [newId] = useState(randomUUID);
  const [unit, setUnit] = useState<'portion' | 'grams'>(item.portion ? 'portion' : 'grams');
  const [amount, setAmount] = useState(item.portion ? '1' : inputNumber(item.grams));
  const [meal, setMeal] = useState(item.meal);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const typed = parseNumber(amount);
  const grams = typed === null ? null : Math.round(typed * (unit === 'portion' ? item.portion!.grams : 1) * 100) / 100;
  const valid = grams !== null && grams > 0 && grams <= MAX_GRAMS;
  const nutrients = nutrientsFor(item, valid ? grams : 0);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
      router.dismissTo(student ? { pathname: '/sugestao', params: { student } } : '/');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  function save() {
    if (!valid) return setError('Informe uma quantidade maior que zero e de até 10 kg.');
    const changes = { grams, meal };
    if (savedId) return run(() => (student ? data.updateSuggested(savedId, changes) : data.updateEntry(savedId, changes)));
    const added = { id: newId, food_id: foodId!, ...changes };
    run(() => (student ? data.addSuggested({ ...added, student_id: student }) : data.addEntry({ ...added, entry_date: day })));
  }

  return (
    <Screen>
      <T variant="title" role="heading">{item.name}</T>
      {item.portion ? (
        <Choice
          label="Medida"
          options={[
            { value: 'portion', label: `${item.portion.label} (${formatNumber(item.portion.grams, 1)} g)` },
            { value: 'grams', label: 'Gramas' },
          ]}
          value={unit}
          onChange={(next) => {
            if (next === unit) return;
            setUnit(next);
            setAmount(next === 'portion' ? '1' : inputNumber(item.portion!.grams));
          }}
        />
      ) : null}
      <Field label="Quantidade" unit={unit === 'grams' ? 'g' : undefined} value={amount} onChangeText={setAmount} inputMode="decimal" selectTextOnFocus />
      <Choice label="Refeição" options={MEALS} value={meal} onChange={setMeal} />
      <Card>
        <View style={styles.row}>
          <T variant="strong">Calorias</T>
          <T variant="strong">{formatNumber(nutrients.kcal)} kcal</T>
        </View>
        <Line label="Carboidratos" value={nutrients.carbs_g} />
        <Line label="Proteínas" value={nutrients.protein_g} />
        <Line label="Gorduras" value={nutrients.fat_g} />
      </Card>
      <FieldError>{error}</FieldError>
      <View style={styles.actions}>
        <Button label={savedId ? 'Salvar' : student ? 'Adicionar à sugestão' : 'Adicionar ao diário'} onPress={save} busy={busy} />
        {savedId ? <DeleteButton busy={busy} onConfirm={() => run(() => (student ? data.deleteSuggested(savedId) : data.deleteEntry(savedId)))} /> : null}
        {item.own ? (
          <Button
            label="Editar alimento"
            variant="quiet"
            onPress={() => router.push({ pathname: '/alimento', params: { foodId, day, student, meal } })}
          />
        ) : null}
      </View>
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.row}>
      <T tone="text-muted">{label}</T>
      <T>{formatNumber(value, 1)} g</T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  actions: { gap: space.sm },
});

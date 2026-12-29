import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { data } from '../data';
import type { Weight } from '../data/types';
import { errorMessage } from '../lib/errors';
import { formatDate, formatNumber, inputNumber, maskDate, parseDate, today } from '../lib/format';
import { readWeight, type WeightErrors, type WeightForm as Form } from '../lib/forms';
import { isUnusual } from '../lib/weight';
import { useAction } from '../useAction';
import { useLoad } from '../useLoad';
import { Button, DeleteButton, Field, FieldError, LoadError, Loading, Notice, Screen, T } from '../ui/components';
import { space } from '../ui/theme';

export default function WeightEntry() {
  const { day } = useLocalSearchParams<{ day?: string }>();
  const { value: weights, error, reload } = useLoad(() => data.getWeights(), []);
  if (error) return <LoadError message={errorMessage(error)} onRetry={reload} />;
  if (!weights) return <Loading />;
  return <WeightForm weights={weights} editing={weights.find((w) => w.entry_date === day)} />;
}

function WeightForm({ weights, editing }: { weights: Weight[]; editing?: Weight }) {
  const [form, setForm] = useState<Form>({
    date: formatDate(editing?.entry_date ?? today()),
    weight: editing ? inputNumber(editing.weight_kg) : '',
  });
  const [errors, setErrors] = useState<WeightErrors>({});
  const [doubt, setDoubt] = useState(false);
  const { busy, error, run } = useAction();

  const day = parseDate(form.date);
  const replaced = editing ? undefined : weights.find((w) => w.entry_date === day);
  const change = (changes: Partial<Form>) => {
    setForm({ ...form, ...changes });
    setErrors({});
    setDoubt(false);
  };
  const finish = (action: Promise<void>) => action.then(() => router.dismissTo('/progresso'));

  function save() {
    const result = readWeight(form, today());
    if (!result.ok) return setErrors(result.errors);
    if (!doubt && isUnusual(weights, result.weight)) return setDoubt(true);
    run(() => finish(data.saveWeight(result.weight)));
  }

  return (
    <Screen>
      {editing ? (
        <T variant="title" role="heading">{form.date}</T>
      ) : (
        <Field
          label="Data"
          placeholder="dia/mês/ano"
          value={form.date}
          onChangeText={(text) => change({ date: maskDate(text) })}
          inputMode="numeric"
          maxLength={10}
          error={errors.date}
        />
      )}
      <Field
        label="Peso"
        unit="kg"
        value={form.weight}
        onChangeText={(weight) => change({ weight })}
        inputMode="decimal"
        autoFocus
        selectTextOnFocus
        onSubmitEditing={save}
        error={errors.weight}
      />
      {replaced ? <Notice>Você já registrou {formatNumber(replaced.weight_kg, 2)} kg neste dia. Ao salvar, o novo valor fica no lugar.</Notice> : null}
      {doubt ? <Notice tone="warning">Este peso está bem diferente do registro mais próximo. Se estiver certo, toque em salvar de novo.</Notice> : null}
      <FieldError>{error}</FieldError>
      <View style={styles.actions}>
        <Button label="Salvar" onPress={save} busy={busy} />
        {editing ? <DeleteButton busy={busy} onConfirm={() => run(() => finish(data.deleteWeight(editing.entry_date)))} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { gap: space.sm } });

import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { data } from '../data';
import type { Food } from '../data/types';
import { errorMessage } from '../lib/errors';
import { inputNumber } from '../lib/format';
import { readFood, type FoodErrors, type FoodForm as Form } from '../lib/forms';
import { useAction } from '../useAction';
import { useLoad } from '../useLoad';
import { Button, DeleteButton, Field, FieldError, LoadError, Loading, Screen, T } from '../ui/components';
import { space } from '../ui/theme';

type Params = { foodId?: string; name?: string; day?: string; student?: string; meal?: string };

export default function OwnFood() {
  const { foodId, name = '', day, student, meal } = useLocalSearchParams<Params>();
  const { value, error, reload } = useLoad(async () => ({ food: foodId ? await data.getFood(foodId) : null }), [foodId]);
  if (error) return <LoadError message={errorMessage(error)} onRetry={reload} />;
  if (!value) return <Loading />;
  return <FoodForm food={value.food} name={name} context={{ day, student, meal }} />;
}

function FoodForm({ food, name, context }: { food: Food | null; name: string; context: Pick<Params, 'day' | 'student' | 'meal'> }) {
  const [id] = useState(() => food?.id ?? randomUUID());
  const [form, setForm] = useState<Form>(
    food
      ? {
          name: food.name,
          kcal: inputNumber(food.kcal_100g),
          carbs: inputNumber(food.carbs_100g),
          protein: inputNumber(food.protein_100g),
          fat: inputNumber(food.fat_100g),
          portionLabel: food.portion_label ?? '',
          portionGrams: food.portion_grams ? inputNumber(food.portion_grams) : '',
        }
      : { name, kcal: '', carbs: '', protein: '', fat: '', portionLabel: '', portionGrams: '' },
  );
  const [errors, setErrors] = useState<FoodErrors>({});
  const { busy, error, run } = useAction();

  const field = (key: keyof Form) => ({
    value: form[key],
    error: errors[key],
    onChangeText: (text: string) => {
      setForm((current) => ({ ...current, [key]: text }));
      setErrors((current) => ({ ...current, [key]: undefined, total: undefined }));
    },
  });

  function save() {
    const result = readFood(form);
    if (!result.ok) return setErrors(result.errors);
    run(async () => {
      await data.saveFood({ id, ...result.food });
      const portion = { pathname: '/porcao', params: { ...context, foodId: id } } as const;
      if (food) router.dismissTo(portion);
      else router.replace(portion);
    });
  }

  return (
    <Screen>
      <Field label="Nome" placeholder="Ex.: Pão da padaria" maxLength={200} {...field('name')} />
      <T tone="text-muted">Copie os valores da coluna de 100 g do rótulo.</T>
      <Field label="Calorias" unit="kcal" inputMode="decimal" {...field('kcal')} />
      <Field label="Carboidratos" unit="g" inputMode="decimal" {...field('carbs')} />
      <Field label="Proteínas" unit="g" inputMode="decimal" {...field('protein')} />
      <Field label="Gorduras" unit="g" inputMode="decimal" {...field('fat')} />
      <FieldError>{errors.total}</FieldError>
      <T tone="text-muted">Se quiser, informe uma medida para não precisar pesar.</T>
      <Field label="Medida (opcional)" placeholder="Ex.: 1 fatia" maxLength={60} {...field('portionLabel')} />
      <Field label="Peso da medida" unit="g" inputMode="decimal" {...field('portionGrams')} />
      {Object.values(errors).some(Boolean) ? <FieldError>Revise os campos marcados acima.</FieldError> : null}
      <FieldError>{error}</FieldError>
      <View style={styles.actions}>
        <Button label={food ? 'Salvar' : 'Salvar e escolher a quantidade'} onPress={save} busy={busy} />
        {food ? (
          <DeleteButton
            label="Excluir alimento"
            warning="O alimento sai da busca. O que você já registrou no diário não muda."
            busy={busy}
            onConfirm={() => run(async () => {
              await data.deleteFood(id);
              router.dismissTo(context.student ? { pathname: '/sugestao', params: { student: context.student } } : '/');
            })}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { gap: space.sm } });

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { data } from '../data';
import type { Food } from '../data/types';
import { errorMessage } from '../lib/errors';
import { formatNumber } from '../lib/format';
import { useLoad } from '../useLoad';
import { Button, Field, LoadError, Loading, Screen, T } from '../ui/components';
import { color, size, space } from '../ui/theme';

const TYPING_PAUSE_MS = 250;

export default function Search() {
  const params = useLocalSearchParams<{ day?: string; student?: string; meal: string }>();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const { value, error, reload } = useLoad(
    async () => ({ query, foods: query ? await data.searchFoods(query) : await data.recentFoods() }),
    [query],
  );

  return (
    <Screen>
      <Field label="Buscar alimento" value={text} onChangeText={setText} placeholder="Ex.: arroz cozido" autoFocus autoCorrect={false} />
      {error ? (
        <LoadError message={errorMessage(error)} onRetry={reload} />
      ) : value?.query !== query ? (
        <Loading />
      ) : value.foods.length === 0 ? (
        <T tone="text-muted" aria-live="polite">
          {query ? `Nada encontrado para "${query}". Tente uma palavra mais simples ou crie o alimento.` : 'Os alimentos que você registrar aparecem aqui.'}
        </T>
      ) : (
        <View>
          {query ? null : <T variant="strong" tone="text-muted">Recentes</T>}
          {value.foods.map((food) => (
            <Result key={food.id} food={food} onPress={() => router.push({ pathname: '/porcao', params: { ...params, foodId: food.id } })} />
          ))}
          <T variant="sm" tone="text-muted" style={styles.sources}>Fontes: TACO (NEPA/Unicamp), IBGE e USDA. Valores médios.</T>
        </View>
      )}
      <Button
        label="Criar alimento"
        variant="secondary"
        onPress={() => router.push({ pathname: '/alimento', params: { ...params, name: text.trim() } })}
      />
    </Screen>
  );
}

function Result({ food, onPress }: { food: Food; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      aria-label={`${food.name}, ${formatNumber(food.kcal_100g)} calorias em 100 gramas`}
      onPress={onPress}
      style={styles.result}
    >
      <T>{food.name}</T>
      <T variant="sm" tone="text-muted">{food.source === 'user' ? 'Criado por você · ' : ''}{formatNumber(food.kcal_100g)} kcal em 100 g</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sources: { marginTop: space.lg },
  result: { minHeight: size.touch, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: color.border },
});

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { data } from '../../data';
import type { Weight } from '../../data/types';
import { errorMessage } from '../../lib/errors';
import { formatDate, formatNumber } from '../../lib/format';
import { useLoad } from '../../useLoad';
import { Button, Card, LoadError, Loading, Screen, T } from '../../ui/components';
import { color, size, space } from '../../ui/theme';
import { WeightChart } from '../../ui/WeightChart';

const PAGE = 30;

export default function Progress() {
  const { value: weights, error, reload } = useLoad(() => data.getWeights(), []);
  if (error) return <LoadError message={errorMessage(error)} onRetry={reload} />;
  if (!weights) return <Loading />;
  return (
    <Screen>
      {weights.length > 0 ? (
        <Card>
          <Latest weights={weights} />
          <WeightChart weights={weights} />
        </Card>
      ) : (
        <T tone="text-muted">Você ainda não registrou seu peso. O gráfico aparece a partir do primeiro registro.</T>
      )}
      <Button label="Registrar peso" onPress={() => router.push('/peso')} />
      {weights.length > 0 ? <History weights={weights} /> : null}
    </Screen>
  );
}

function Latest({ weights }: { weights: Weight[] }) {
  const first = weights[0];
  const last = weights.at(-1)!;
  const change = last.weight_kg - first.weight_kg;
  const text = `${formatNumber(Math.abs(change), 2)} kg ${change < 0 ? 'a menos' : 'a mais'} desde ${formatDate(first.entry_date)}`;
  return (
    <View>
      <T tone="text-muted">Último peso</T>
      <T variant="display">{formatNumber(last.weight_kg, 2)} kg</T>
      <T tone="text-muted">
        {weights.length === 1 ? 'Registre mais um dia para ver a evolução.' : change === 0 ? `Igual a ${formatDate(first.entry_date)}` : text}
      </T>
    </View>
  );
}

function History({ weights }: { weights: Weight[] }) {
  const [shown, setShown] = useState(PAGE);
  return (
    <Card>
      <T variant="strong" role="heading" aria-level={2}>Registros</T>
      {[...weights].reverse().slice(0, shown).map(({ entry_date, weight_kg }) => (
        <Pressable
          key={entry_date}
          role="button"
          aria-label={`Editar ${formatDate(entry_date)}, ${formatNumber(weight_kg, 2)} quilos`}
          onPress={() => router.push({ pathname: '/peso', params: { day: entry_date } })}
          style={styles.row}
        >
          <T>{formatDate(entry_date)}</T>
          <T style={styles.numbers}>{formatNumber(weight_kg, 2)} kg</T>
        </Pressable>
      ))}
      {weights.length > shown ? <Button label="Ver mais" variant="secondary" onPress={() => setShown(shown + PAGE)} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: size.touch,
    paddingVertical: space.sm,
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  numbers: { fontVariant: ['tabular-nums'] },
});

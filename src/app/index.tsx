import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { data, isDemo } from '../data';
import type { DatedGoal, Entry, Totals } from '../data/types';
import { goalFor, sumTotals } from '../lib/diary';
import { errorMessage } from '../lib/errors';
import { addDays, dayLabel, formatNumber, today } from '../lib/format';
import { macroGrams } from '../lib/goal';
import { MEALS } from '../labels';
import { useLoad } from '../useLoad';
import { Button, Card, LoadError, Loading, Notice, Progress, Screen, T } from '../ui/components';
import { color, size, space } from '../ui/theme';

export default function Diary() {
  const [day, setDay] = useState(today);
  const { value, error, reload } = useLoad(async () => {
    const [goals, entries] = await Promise.all([data.getGoals(), data.getEntries(day)]);
    return { day, entries, goal: goalFor(goals, day) };
  }, [day]);
  const label = dayLabel(day, today());

  return (
    <Screen>
      <View style={styles.days}>
        <Button label="‹" accessibilityLabel="Dia anterior" variant="secondary" onPress={() => setDay(addDays(day, -1))} />
        <T variant="title" role="heading" aria-live="polite">{label}</T>
        <Button label="›" accessibilityLabel="Próximo dia" variant="secondary" onPress={() => setDay(addDays(day, 1))} />
      </View>
      {error ? (
        <LoadError message={errorMessage(error)} onRetry={reload} />
      ) : value?.day !== day || !value.goal ? (
        <Loading />
      ) : (
        <>
          <Summary goal={value.goal} totals={sumTotals(value.entries)} />
          {MEALS.map((meal) => (
            <MealCard
              key={meal.value}
              label={meal.label}
              entries={value.entries.filter((entry) => entry.meal === meal.value)}
              onAdd={() => router.push({ pathname: '/buscar', params: { day, meal: meal.value } })}
            />
          ))}
        </>
      )}
      {isDemo ? <Notice>Modo demonstração: alimentos de exemplo, com valores aproximados. Seus dados ficam só neste aparelho.</Notice> : null}
      <Button label="Sair" variant="quiet" onPress={() => data.signOut()} />
    </Screen>
  );
}

function Summary({ goal, totals }: { goal: DatedGoal; totals: Totals }) {
  const grams = macroGrams(goal);
  const left = Math.round(goal.kcal - totals.kcal);
  return (
    <Card>
      <View>
        <T variant="display" tone={left < 0 ? 'warning' : 'text'} style={styles.numbers}>{formatNumber(Math.abs(left))}</T>
        <T tone={left < 0 ? 'warning' : 'text-muted'}>{left < 0 ? 'kcal acima da meta' : 'kcal restantes'}</T>
      </View>
      <Progress large label="Calorias consumidas" value={totals.kcal} goal={goal.kcal} />
      <T variant="sm" tone="text-muted" style={styles.numbers}>
        {formatNumber(totals.kcal)} de {formatNumber(goal.kcal)} kcal
      </T>
      <View style={styles.macros}>
        <Macro label="Carboidratos" value={totals.carbs_g} goal={grams.carbs} />
        <Macro label="Proteínas" value={totals.protein_g} goal={grams.protein} />
        <Macro label="Gorduras" value={totals.fat_g} goal={grams.fat} />
      </View>
    </Card>
  );
}

function Macro({ label, value, goal }: { label: string; value: number; goal: number }) {
  return (
    <View style={styles.macro}>
      <T variant="sm" tone="text-muted" numberOfLines={1}>{label}</T>
      <Progress label={label} value={value} goal={goal} />
      <T variant="sm" style={styles.numbers}>{formatNumber(value)} de {formatNumber(goal)} g</T>
    </View>
  );
}

function MealCard({ label, entries, onAdd }: { label: string; entries: Entry[]; onAdd: () => void }) {
  return (
    <Card>
      <View style={styles.row}>
        <T variant="strong" role="heading" aria-level={2}>{label}</T>
        {entries.length > 0 ? <T variant="strong" style={styles.numbers}>{formatNumber(sumTotals(entries).kcal)} kcal</T> : null}
      </View>
      {entries.map((entry) => (
        <Pressable
          key={entry.id}
          role="button"
          aria-label={`Editar ${entry.food_name}, ${formatNumber(entry.grams)} gramas, ${formatNumber(entry.kcal)} calorias`}
          onPress={() => router.push({ pathname: '/porcao', params: { entryId: entry.id } })}
          style={[styles.row, styles.entry]}
        >
          <View style={styles.name}>
            <T>{entry.food_name}</T>
            <T variant="sm" tone="text-muted">{formatNumber(entry.grams, 1)} g</T>
          </View>
          <T style={styles.numbers}>{formatNumber(entry.kcal)}</T>
        </Pressable>
      ))}
      <Button label="Adicionar" accessibilityLabel={`Adicionar em ${label}`} variant="secondary" onPress={onAdd} />
    </Card>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  numbers: { fontVariant: ['tabular-nums'] },
  macros: { flexDirection: 'row', gap: space.lg },
  macro: { flex: 1, gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  entry: { minHeight: size.touch, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: color.border },
  name: { flex: 1 },
});

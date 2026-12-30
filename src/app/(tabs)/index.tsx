import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { data, isDemo } from '../../data';
import type { DatedGoal, Totals } from '../../data/types';
import { goalFor, sumTotals } from '../../lib/diary';
import { errorMessage } from '../../lib/errors';
import { addDays, dayLabel, formatNumber, today } from '../../lib/format';
import { macroGrams } from '../../lib/goal';
import { MEALS } from '../../labels';
import { useLoad } from '../../useLoad';
import { Button, Card, Choice, LoadError, Loading, Notice, Progress, Screen, T } from '../../ui/components';
import { MealCard } from '../../ui/MealCard';
import { Suggestion } from '../../ui/Suggestion';
import { space } from '../../ui/theme';

const VIEWS = [
  { value: 'diary', label: 'O que comi' },
  { value: 'suggestion', label: 'Sugestão do personal' },
] as const;

export default function Diary() {
  const [day, setDay] = useState(today);
  const [view, setView] = useState<(typeof VIEWS)[number]['value']>('diary');
  const { value, error, reload } = useLoad(async () => {
    const [goals, entries, suggestion] = await Promise.all([
      data.getGoals(),
      data.getEntries(day),
      // Se só a sugestão falhar, o diário continua funcionando
      data.getMySuggestion().catch(() => null),
    ]);
    return { day, entries, suggestion, goal: goalFor(goals, day) };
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
          {value.suggestion === null ? <Notice tone="warning">Não foi possível abrir a sugestão do seu personal agora.</Notice> : null}
          {value.suggestion?.length ? <Choice label="Mostrar" options={VIEWS} value={view} onChange={setView} /> : null}
          {value.suggestion?.length && view === 'suggestion' ? (
            <Suggestion day={day} items={value.suggestion} entries={value.entries} onChange={reload} />
          ) : (
            MEALS.map((meal) => (
              <MealCard
                key={meal.value}
                label={meal.label}
                items={value.entries.filter((entry) => entry.meal === meal.value)}
                onOpen={(entry) => router.push({ pathname: '/porcao', params: { entryId: entry.id } })}
                onAdd={() => router.push({ pathname: '/buscar', params: { day, meal: meal.value } })}
              />
            ))
          )}
        </>
      )}
      {isDemo ? <Notice>Modo demonstração: seus dados ficam só neste aparelho.</Notice> : null}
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

const styles = StyleSheet.create({
  days: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  numbers: { fontVariant: ['tabular-nums'] },
  macros: { flexDirection: 'row', gap: space.lg },
  macro: { flex: 1, gap: space.xs },
});

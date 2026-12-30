import { useState } from 'react';
import { data } from '../data';
import type { Entry, Suggested } from '../data/types';
import { sumTotals } from '../lib/diary';
import { errorMessage } from '../lib/errors';
import { formatNumber } from '../lib/format';
import { MEALS } from '../labels';
import { Button, Card, FieldError, Notice, T } from './components';
import { ItemText, MealHeader, MealRow } from './MealCard';

/** O aluno vê o que o personal sugeriu e registra só o que comeu. */
export function Suggestion({ day, items, entries, onChange }: { day: string; items: Suggested[]; entries: Entry[]; onChange: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const done = new Set(entries.map((entry) => entry.suggestion_id));

  async function follow(chosen: Suggested[]) {
    setBusy(true);
    setError(undefined);
    try {
      await data.follow(day, chosen);
      await onChange();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <T tone="text-muted">
        Seu personal sugeriu {formatNumber(sumTotals(items).kcal)} kcal para o dia. Registre o que você comeu daqui. Se comeu
        outra coisa, adicione em "O que comi".
      </T>
      <FieldError>{error}</FieldError>
      {MEALS.map((meal) => {
        const suggested = items.filter((item) => item.meal === meal.value);
        const pending = suggested.filter((item) => !done.has(item.id));
        if (suggested.length === 0) return null;
        return (
          <Card key={meal.value}>
            <MealHeader label={meal.label} items={suggested} />
            {suggested.map((item) => (
              <MealRow key={item.id}>
                <ItemText item={item} showKcal />
                {done.has(item.id) ? (
                  <T variant="strong" tone="accent">✓ Registrado</T>
                ) : (
                  <Button
                    label="Comi isto"
                    accessibilityLabel={`Comi isto: ${item.food_name}, ${formatNumber(item.grams)} gramas`}
                    variant="secondary"
                    busy={busy}
                    onPress={() => follow([item])}
                  />
                )}
              </MealRow>
            ))}
            {pending.length > 1 ? (
              <Button
                label={pending.length === suggested.length ? 'Registrar a refeição toda' : 'Registrar o que falta'}
                accessibilityLabel={`Registrar ${pending.length} itens em ${meal.label}`}
                busy={busy}
                onPress={() => follow(pending)}
              />
            ) : null}
          </Card>
        );
      })}
      <Notice>
        É uma sugestão e não substitui a orientação de um nutricionista. Seu personal vê sua meta de calorias, mas não o que você
        registra nem seu peso.
      </Notice>
    </>
  );
}

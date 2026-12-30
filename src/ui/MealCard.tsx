import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Totals } from '../data/types';
import { sumTotals } from '../lib/diary';
import { formatNumber } from '../lib/format';
import { Button, Card, T } from './components';
import { color, size, space } from './theme';

type Item = Totals & { id: string; food_name: string; grams: number };

export function MealCard<I extends Item>({ label, items, onOpen, onAdd }: { label: string; items: I[]; onOpen: (item: I) => void; onAdd: () => void }) {
  return (
    <Card>
      <MealHeader label={label} items={items} />
      {items.map((item) => (
        <Pressable
          key={item.id}
          role="button"
          aria-label={`Editar ${item.food_name}, ${formatNumber(item.grams)} gramas, ${formatNumber(item.kcal)} calorias`}
          onPress={() => onOpen(item)}
          style={styles.item}
        >
          <ItemText item={item} />
          <T style={styles.numbers}>{formatNumber(item.kcal)}</T>
        </Pressable>
      ))}
      <Button label="Adicionar" accessibilityLabel={`Adicionar em ${label}`} variant="secondary" onPress={onAdd} />
    </Card>
  );
}

export function MealHeader({ label, items }: { label: string; items: Totals[] }) {
  return (
    <View style={styles.row}>
      <T variant="strong" role="heading" aria-level={2}>{label}</T>
      {items.length > 0 ? <T variant="strong" style={styles.numbers}>{formatNumber(sumTotals(items).kcal)} kcal</T> : null}
    </View>
  );
}

export function MealRow({ children }: { children: ReactNode }) {
  return <View style={styles.item}>{children}</View>;
}

export function ItemText({ item, showKcal = false }: { item: Item; showKcal?: boolean }) {
  return (
    <View style={styles.name}>
      <T>{item.food_name}</T>
      <T variant="sm" tone="text-muted">
        {formatNumber(item.grams, 1)} g{showKcal ? ` · ${formatNumber(item.kcal)} kcal` : ''}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  numbers: { fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    minHeight: size.touch,
    paddingVertical: space.sm,
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  name: { flex: 1 },
});

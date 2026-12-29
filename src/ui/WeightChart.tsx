import { useState } from 'react';
import { Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import type { Weight } from '../data/types';
import { formatDate, formatNumber } from '../lib/format';
import { weightChart } from '../lib/weight';
import { T } from './components';
import { color, space } from './theme';

const HEIGHT = 200;
const AXIS = 40;
const EDGE = 8;
const DOT = 8;
const RING = 2;
const LINE = 2;
const MAX_DOTS = 31;

/** Espera pelo menos um peso, em ordem de data. A lista da tela traz os mesmos valores em texto. */
export function WeightChart({ weights }: { weights: Weight[] }) {
  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState<number | null>(null);
  const { points, ticks } = weightChart(weights);
  const xy = points.map((p) => ({ x: EDGE + p.x * (width - EDGE * 2), y: p.y * HEIGHT }));
  const last = weights.length - 1;
  const selected = touched === null ? null : Math.min(touched, last);
  const first = weights[0];

  const select = (x: number) =>
    setTouched(xy.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(xy[best].x - x) ? i : best), 0));
  const onTouch = (event: GestureResponderEvent) => select(event.nativeEvent.locationX);

  return (
    <View style={styles.chart}>
      <T variant="sm" tone={selected === null ? 'text-muted' : 'text'}>
        {selected === null
          ? 'Toque no gráfico para ver cada dia.'
          : `${formatDate(weights[selected].entry_date)}: ${formatNumber(weights[selected].weight_kg, 2)} kg`}
      </T>
      <View
        role="img"
        aria-label={`Gráfico de peso: de ${formatNumber(first.weight_kg, 2)} kg em ${formatDate(first.entry_date)} a ${formatNumber(weights[last].weight_kg, 2)} kg em ${formatDate(weights[last].entry_date)}`}
        style={styles.body}
      >
        {ticks.map(({ kg, y }) => (
          <View key={kg} style={[styles.tick, { top: y * HEIGHT }]}>
            <T variant="sm" tone="text-muted" style={styles.tickLabel}>{formatNumber(kg, 1)}</T>
            <View style={styles.grid} />
          </View>
        ))}
        <View
          style={styles.plot}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onResponderGrant={onTouch}
          onResponderMove={onTouch}
          onPointerMove={Platform.OS === 'web' ? (event) => select(event.nativeEvent.offsetX) : undefined}
          onPointerLeave={Platform.OS === 'web' ? () => setTouched(null) : undefined}
        >
          {width > 0 ? (
            <View style={styles.marks}>
              {selected === null ? null : <View style={[styles.cursor, { left: xy[selected].x }]} />}
              {xy.slice(1).map((to, i) => <Segment key={i} from={xy[i]} to={to} />)}
              {xy.map((p, i) =>
                i === last || i === selected || xy.length <= MAX_DOTS ? <Dot key={i} {...p} large={i === selected} /> : null,
              )}
            </View>
          ) : null}
        </View>
      </View>
      <View style={[styles.dates, last === 0 && styles.oneDate]}>
        <T variant="sm" tone="text-muted">{formatDate(first.entry_date)}</T>
        {last > 0 ? <T variant="sm" tone="text-muted">{formatDate(weights[last].entry_date)}</T> : null}
      </View>
    </View>
  );
}

type Point = { x: number; y: number };

function Segment({ from, to }: { from: Point; to: Point }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return (
    <View
      style={[
        styles.segment,
        {
          width: length,
          left: (from.x + to.x - length) / 2,
          top: (from.y + to.y - LINE) / 2,
          transform: [{ rotate: `${angle}rad` }],
        },
      ]}
    />
  );
}

function Dot({ x, y, large }: Point & { large: boolean }) {
  const outer = DOT * (large ? 1.5 : 1) + RING * 2;
  return <View style={[styles.dot, { width: outer, height: outer, borderRadius: outer / 2, left: x - outer / 2, top: y - outer / 2 }]} />;
}

const styles = StyleSheet.create({
  chart: { gap: space.lg },
  body: { height: HEIGHT },
  tick: { position: 'absolute', left: 0, right: 0, height: 0, flexDirection: 'row', alignItems: 'center' },
  tickLabel: { width: AXIS, fontVariant: ['tabular-nums'] },
  grid: { flex: 1, height: 1, backgroundColor: color.border },
  plot: { position: 'absolute', left: AXIS, right: 0, top: 0, bottom: 0 },
  marks: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  cursor: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: color['border-input'] },
  segment: { position: 'absolute', height: LINE, borderRadius: LINE / 2, backgroundColor: color.accent },
  dot: { position: 'absolute', backgroundColor: color.accent, borderWidth: RING, borderColor: color.surface },
  dates: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: AXIS },
  oneDate: { justifyContent: 'center' },
});

import { useId, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { color, radius, size, space, type } from './theme';

export function T({
  variant = 'base',
  tone = 'text',
  style,
  ...props
}: TextProps & { variant?: keyof typeof type; tone?: keyof typeof color }) {
  return <Text {...props} style={[type[variant], { color: color[tone] }, style]} />;
}

export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  busy = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  busy?: boolean;
  accessibilityLabel?: string;
}) {
  const tone = ({ primary: 'on-accent', secondary: 'text', quiet: 'accent', danger: 'danger' } as const)[variant];
  return (
    <Pressable
      role="button"
      aria-label={accessibilityLabel ?? label}
      aria-busy={busy}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, buttons[variant], (pressed || busy) && styles.dimmed]}
    >
      {busy ? <ActivityIndicator color={color[tone]} /> : <T variant="strong" tone={tone}>{label}</T>}
    </Pressable>
  );
}

/** Pede um segundo toque antes de executar. */
export function DeleteButton({
  label = 'Excluir',
  confirmLabel = 'Confirmar exclusão',
  warning,
  busy,
  onConfirm,
}: {
  label?: string;
  confirmLabel?: string;
  warning?: string;
  busy: boolean;
  onConfirm: () => void;
}) {
  const [asked, setAsked] = useState(false);
  if (!asked) return <Button label={label} variant="quiet" onPress={() => setAsked(true)} />;
  return (
    <>
      {warning ? <T role="alert">{warning}</T> : null}
      <Button label={confirmLabel} variant="danger" busy={busy} onPress={onConfirm} />
    </>
  );
}

export function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return <T variant="sm" tone="danger" role="alert">{children}</T>;
}

export function Field({
  label,
  error,
  unit,
  ...input
}: TextInputProps & { label: string; error?: string; unit?: string }) {
  return (
    <View style={styles.field}>
      <T variant="strong">{label}</T>
      <View style={[styles.inputBox, error ? styles.inputError : null]}>
        <TextInput
          aria-label={unit ? `${label}, em ${unit}` : label}
          placeholderTextColor={color['text-muted']}
          selectionColor={color.accent}
          {...input}
          style={[type.base, styles.input]}
        />
        {unit ? <T tone="text-muted">{unit}</T> : null}
      </View>
      <FieldError>{error}</FieldError>
    </View>
  );
}

// No navegador, a barra de espaço só aciona role="button"
const onSpace = (action: () => void): Pick<PressableProps, 'onKeyDown'> =>
  Platform.OS !== 'web'
    ? {}
    : {
        onKeyDown: (event) => {
          if (event.nativeEvent.key !== ' ') return;
          event.preventDefault();
          action();
        },
      };

export function Choice<V extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: readonly { value: V; label: string; hint?: string }[];
  value: V | null;
  onChange: (value: V) => void;
  error?: string;
}) {
  const id = useId();
  return (
    <View style={styles.field}>
      <T variant="strong" nativeID={id}>{label}</T>
      <View role="radiogroup" aria-labelledby={id} style={styles.options}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={selected}
              aria-label={option.hint ? `${option.label}, ${option.hint}` : option.label}
              onPress={() => onChange(option.value)}
              {...onSpace(() => onChange(option.value))}
              style={[styles.option, option.hint ? styles.optionWide : null, selected && styles.optionSelected]}
            >
              <T variant="strong" tone={selected ? 'accent' : 'text'}>{selected ? `✓ ${option.label}` : option.label}</T>
              {option.hint ? <T variant="sm" tone="text-muted">{option.hint}</T> : null}
            </Pressable>
          );
        })}
      </View>
      <FieldError>{error}</FieldError>
    </View>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  error,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}) {
  return (
    <View style={styles.field}>
      <Pressable
        role="checkbox"
        aria-checked={checked}
        aria-label={label}
        onPress={() => onChange(!checked)}
        {...onSpace(() => onChange(!checked))}
        style={styles.checkRow}
      >
        <View style={[styles.checkBox, checked && styles.checkBoxOn]}>
          {checked ? <T variant="strong" tone="on-accent">✓</T> : null}
        </View>
        <T style={styles.fill}>{label}</T>
      </Pressable>
      <FieldError>{error}</FieldError>
    </View>
  );
}

export function Progress({
  label,
  value,
  goal,
  large = false,
}: {
  label: string;
  value: number;
  goal: number;
  large?: boolean;
}) {
  const ratio = goal > 0 ? Math.min(value / goal, 1) : 0;
  return (
    <View
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(goal)}
      aria-valuenow={Math.round(Math.min(value, goal))}
      style={[styles.track, large && styles.trackLarge]}
    >
      <View style={[styles.bar, { width: `${ratio * 100}%` }, value > goal && styles.barOver]} />
    </View>
  );
}

export function Notice({ children, tone = 'text-muted' }: { children: ReactNode; tone?: 'text-muted' | 'warning' | 'info' }) {
  return (
    <View style={[styles.notice, { borderColor: color[tone] }]}>
      <T variant="sm" tone={tone}>{children}</T>
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={color.accent} aria-label="Carregando" />
    </View>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.center}>
      <T role="alert" style={styles.centerText}>{message}</T>
      <Button label="Tentar de novo" variant="secondary" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: color.bg },
  content: { width: '100%', maxWidth: size.content, alignSelf: 'center', padding: space.lg, gap: space.xl, flexGrow: 1 },
  card: { backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg, gap: space.md },
  button: {
    minHeight: size.touch,
    borderRadius: radius.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: { opacity: 0.7 },
  field: { gap: space.sm },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingRight: space.lg,
    minHeight: size.touch,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color['border-input'],
    borderRadius: radius.sm,
  },
  inputError: { borderColor: color.danger },
  input: { flex: 1, minWidth: 0, minHeight: size.touch, paddingHorizontal: space.lg, color: color.text, borderRadius: radius.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  option: {
    minHeight: size.touch,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderWidth: 1,
    borderColor: color['border-input'],
    borderRadius: radius.sm,
  },
  optionWide: { width: '100%' },
  optionSelected: { borderColor: color.accent, backgroundColor: color['surface-2'] },
  checkRow: { flexDirection: 'row', gap: space.md, minHeight: size.touch, alignItems: 'flex-start' },
  checkBox: {
    width: space.xl,
    height: space.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: color['border-input'],
    borderRadius: space.xs,
  },
  checkBoxOn: { backgroundColor: color.accent, borderColor: color.accent },
  track: { height: size.bar, borderRadius: radius.pill, backgroundColor: color['surface-2'], overflow: 'hidden' },
  trackLarge: { height: size.barLarge },
  bar: { height: '100%', borderRadius: radius.pill, backgroundColor: color.accent },
  barOver: { backgroundColor: color.warning },
  notice: { borderWidth: 1, borderRadius: radius.sm, padding: space.md },
  center: { flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl, backgroundColor: color.bg },
  centerText: { textAlign: 'center' },
});

const buttons = StyleSheet.create({
  primary: { backgroundColor: color.accent },
  secondary: { borderWidth: 1, borderColor: color['border-input'] },
  quiet: {},
  danger: { borderWidth: 1, borderColor: color.danger },
});

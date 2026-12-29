import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { data } from '../data';
import type { Profile } from '../data/types';
import { ACTIVITIES, OBJECTIVES } from '../labels';
import { errorMessage } from '../lib/errors';
import { formatDate, formatNumber, inputNumber, maskDate, today } from '../lib/format';
import { readGoal, readProfile, type GoalErrors, type GoalForm, type ProfileErrors, type ProfileForm } from '../lib/forms';
import { DEFAULT_MACROS, macroGrams, suggestGoal, type Body, type Goal } from '../lib/goal';
import { Button, Checkbox, Choice, Field, FieldError, Notice, Screen, T } from './components';
import { space } from './theme';

// Rascunho: trocar ao aprovar o texto jurídico
const CONSENT_VERSION = 'rascunho-2026-12';

const SEXES = [
  { value: 'female', label: 'Feminino' },
  { value: 'male', label: 'Masculino' },
] as const;
const EMPTY_FORM: ProfileForm = {
  birthDate: '', sex: null, height: '', weight: '', activity: null, objective: null, consent: false,
};

/** O que a pessoa já tem salvo, ao mudar a meta depois do cadastro. */
export type Saved = { profile: Profile; weightKg: number | null; goal: Goal };

const toForm = ({ profile, weightKg }: Saved): ProfileForm => ({
  birthDate: formatDate(profile.birth_date),
  sex: profile.sex,
  height: String(profile.height_cm),
  weight: weightKg === null ? '' : inputNumber(weightKg),
  activity: profile.activity_level,
  objective: profile.objective,
  consent: true,
});

/** Dados e depois meta. Com startAtGoal, abre direto na meta atual. */
export function GoalWizard({ saved, startAtGoal = false, onSaved }: { saved?: Saved; startAtGoal?: boolean; onSaved: () => void }) {
  const [form, setForm] = useState(saved ? toForm(saved) : EMPTY_FORM);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [step, setStep] = useState<{ body: Body; keepKcal: boolean } | null>(() => {
    const result = readProfile(form, today());
    return startAtGoal && result.ok ? { body: result.body, keepKcal: true } : null;
  });

  if (step) return <GoalStep {...step} saved={saved} onBack={() => setStep(null)} onSaved={onSaved} />;

  const set = <K extends keyof ProfileForm>(key: K) => (value: ProfileForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  function submit() {
    const result = readProfile(form, today());
    if (result.ok) setStep({ body: result.body, keepKcal: false });
    else setErrors(result.errors);
  }

  return (
    <Screen>
      <T tone="text-muted">Com estes dados calculamos um ponto de partida. Você pode ajustar no próximo passo.</T>
      <Field
        label="Data de nascimento"
        placeholder="dia/mês/ano"
        value={form.birthDate}
        onChangeText={(text) => set('birthDate')(maskDate(text))}
        inputMode="numeric"
        maxLength={10}
        error={errors.birthDate}
      />
      <Choice label="Sexo usado na fórmula" options={SEXES} value={form.sex} onChange={set('sex')} error={errors.sex} />
      <Field label="Altura" unit="cm" value={form.height} onChangeText={set('height')} inputMode="numeric" error={errors.height} />
      <Field label="Peso atual" unit="kg" value={form.weight} onChangeText={set('weight')} inputMode="decimal" error={errors.weight} />
      <Choice label="Atividade física" options={ACTIVITIES} value={form.activity} onChange={set('activity')} error={errors.activity} />
      <Choice label="Objetivo" options={OBJECTIVES} value={form.objective} onChange={set('objective')} error={errors.objective} />
      {saved ? null : (
        <Checkbox
          label="Autorizo o uso dos meus dados de saúde (idade, sexo, altura, peso e alimentação) para calcular minha meta e mostrar meu progresso."
          checked={form.consent}
          onChange={set('consent')}
          error={errors.consent}
        />
      )}
      {Object.values(errors).some(Boolean) ? <FieldError>Revise os campos marcados acima.</FieldError> : null}
      <Button label="Calcular minha meta" onPress={submit} />
    </Screen>
  );
}

function GoalStep({
  body,
  keepKcal,
  saved,
  onBack,
  onSaved,
}: {
  body: Body;
  keepKcal: boolean;
  saved?: Saved;
  onBack: () => void;
  onSaved: () => void;
}) {
  const [suggestion] = useState(() => suggestGoal(body, today()));
  const macros = saved?.goal ?? DEFAULT_MACROS;
  const [form, setForm] = useState<GoalForm>({
    kcal: String(saved && keepKcal ? saved.goal.kcal : suggestion.kcal),
    carbs: String(macros.carbs_pct),
    protein: String(macros.protein_pct),
    fat: String(macros.fat_pct),
  });
  const [errors, setErrors] = useState<GoalErrors>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  const set = (key: keyof GoalForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const current = readGoal(form, body.sex);
  const grams = current.ok ? macroGrams(current.goal) : null;

  async function save() {
    if (!current.ok) return setErrors(current.errors);
    setErrors({});
    setFailure(undefined);
    setBusy(true);
    try {
      await data.saveOnboarding(
        {
          birth_date: body.birthDate,
          sex: body.sex,
          height_cm: body.heightCm,
          activity_level: body.activity,
          objective: body.objective,
          consent_version: saved?.profile.consent_version ?? CONSENT_VERSION,
        },
        body.weightKg === saved?.weightKg ? null : body.weightKg,
        { ...current.goal, starts_on: today() },
      );
      onSaved();
    } catch (e) {
      setFailure(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View>
        <T tone="text-muted">Sugestão para o seu dia</T>
        <T variant="display">{formatNumber(suggestion.kcal)} kcal</T>
      </View>
      {suggestion.notice === 'minimum' ? (
        <Notice tone="warning">
          O cálculo deu um valor menor, mas este é o mínimo que o app sugere. Para comer menos que isso, procure um nutricionista.
        </Notice>
      ) : null}
      {suggestion.notice === 'underweight' ? (
        <Notice tone="warning">
          Seu peso já está abaixo da faixa considerada saudável para a sua altura. Por isso, a sugestão é manter o peso. Procure
          um médico ou nutricionista antes de tentar emagrecer.
        </Notice>
      ) : null}
      <Field label="Calorias por dia" unit="kcal" value={form.kcal} onChangeText={set('kcal')} inputMode="numeric" error={errors.kcal} />
      <Field
        label={`Carboidratos${grams ? ` (${grams.carbs} g)` : ''}`}
        unit="%" value={form.carbs} onChangeText={set('carbs')} inputMode="numeric"
      />
      <Field
        label={`Proteínas${grams ? ` (${grams.protein} g)` : ''}`}
        unit="%" value={form.protein} onChangeText={set('protein')} inputMode="numeric"
      />
      <Field
        label={`Gorduras${grams ? ` (${grams.fat} g)` : ''}`}
        unit="%" value={form.fat} onChangeText={set('fat')} inputMode="numeric"
      />
      <FieldError>{errors.macros}</FieldError>
      <Notice>
        É uma estimativa e não substitui orientação profissional. Não use esta sugestão se você está grávida, amamentando ou tem
        uma condição de saúde que afeta a alimentação.
      </Notice>
      {saved ? <T tone="text-muted">A nova meta vale a partir de hoje. Os dias anteriores não mudam.</T> : null}
      <FieldError>{failure}</FieldError>
      <View style={styles.actions}>
        <Button label="Usar esta meta" onPress={save} busy={busy} />
        <Button label="Voltar aos meus dados" variant="quiet" onPress={onBack} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { gap: space.sm } });

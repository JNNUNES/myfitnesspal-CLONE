import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { data, isDemo } from '../../data';
import { ACTIVITIES, OBJECTIVES } from '../../labels';
import { goalFor } from '../../lib/diary';
import { errorMessage } from '../../lib/errors';
import { formatNumber, today } from '../../lib/format';
import { macroGrams } from '../../lib/goal';
import { useAction } from '../../useAction';
import { useLoad } from '../../useLoad';
import { Button, Card, DeleteButton, FieldError, LoadError, Loading, Screen, T } from '../../ui/components';
import { space } from '../../ui/theme';

const labelOf = (options: readonly { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label ?? '';

export default function Account() {
  const { value, error, reload } = useLoad(async () => {
    const [profile, goals] = await Promise.all([data.getProfile(), data.getGoals()]);
    return { profile, goal: goalFor(goals, today()) };
  }, []);
  const removal = useAction();
  const exit = useAction();

  if (error) return <LoadError message={errorMessage(error)} onRetry={reload} />;
  if (!value?.goal) return <Loading />;
  const { profile, goal } = value;
  const grams = macroGrams(goal);

  return (
    <Screen>
      <Card>
        <T variant="strong" role="heading" aria-level={2}>Meta por dia</T>
        <T variant="title">{formatNumber(goal.kcal)} kcal</T>
        <Line label="Carboidratos" value={`${grams.carbs} g (${goal.carbs_pct}%)`} />
        <Line label="Proteínas" value={`${grams.protein} g (${goal.protein_pct}%)`} />
        <Line label="Gorduras" value={`${grams.fat} g (${goal.fat_pct}%)`} />
        <Button label="Mudar a meta" variant="secondary" onPress={() => router.push('/meta')} />
      </Card>
      <Card>
        <T variant="strong" role="heading" aria-level={2}>Seus dados</T>
        {profile ? (
          <>
            <Line label="Objetivo" value={labelOf(OBJECTIVES, profile.objective)} />
            <Line label="Atividade física" value={labelOf(ACTIVITIES, profile.activity_level)} />
            <Line label="Altura" value={`${profile.height_cm} cm`} />
          </>
        ) : null}
        <Button
          label="Atualizar dados e recalcular"
          variant="secondary"
          onPress={() => router.push({ pathname: '/meta', params: { step: 'dados' } })}
        />
      </Card>
      <Students />
      <View style={styles.actions}>
        <Button label="Privacidade e fontes" variant="secondary" onPress={() => router.push('/sobre')} />
        <Button label="Sair" variant="quiet" busy={exit.busy} onPress={() => exit.run(() => data.signOut())} />
        <FieldError>{exit.error}</FieldError>
        <DeleteButton
          label="Excluir meus dados"
          confirmLabel="Excluir tudo para sempre"
          warning={`Isto apaga sua meta, diário, pesos, alimentos criados e sugestões entre você e seu personal ou seus alunos. Não dá para desfazer.${isDemo ? '' : ' Seu login continua existindo, porque também vale para outro app nosso.'}`}
          busy={removal.busy}
          onConfirm={() => removal.run(() => data.deleteAccount())}
        />
        <FieldError>{removal.error}</FieldError>
      </View>
    </Screen>
  );
}

/** Só aparece para quem é personal com algum aluno ativo. */
function Students() {
  const { value: students, error } = useLoad(() => data.getStudents(), []);
  if (error) return <FieldError>Não foi possível verificar se você tem alunos.</FieldError>;
  if (!students?.length) return null;
  return (
    <Card>
      <T variant="strong" role="heading" aria-level={2}>Área do personal</T>
      <T tone="text-muted">Monte uma sugestão de alimentação para cada aluno.</T>
      <Button label={`Meus alunos (${students.length})`} variant="secondary" onPress={() => router.push('/alunos')} />
    </Card>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <T tone="text-muted">{label}</T>
      <T>{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  actions: { gap: space.sm },
});

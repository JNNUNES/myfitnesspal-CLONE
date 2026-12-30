import { router, useLocalSearchParams } from 'expo-router';
import { data } from '../data';
import type { Student } from '../data/types';
import { MEALS, studentName, studentSummary } from '../labels';
import { errorMessage } from '../lib/errors';
import { formatNumber } from '../lib/format';
import { useAction } from '../useAction';
import { useLoad } from '../useLoad';
import { Button, Card, FieldError, LoadError, Loading, Notice, Screen, T } from '../ui/components';
import { MealCard } from '../ui/MealCard';

export default function StudentSuggestion() {
  const { student: id = '' } = useLocalSearchParams<{ student: string }>();
  const { value, error, reload } = useLoad(async () => {
    const [students, items] = await Promise.all([data.getStudents(), data.getSuggestion(id)]);
    return { student: students.find((s) => s.id === id), others: students.filter((s) => s.id !== id && s.suggestion_kcal !== null), items };
  }, [id]);

  if (error) return <LoadError message={errorMessage(error)} onRetry={reload} />;
  if (!value) return <Loading />;
  const { student, others, items } = value;
  if (!student) return <LoadError message="Este aluno não está mais ativo com você." onRetry={reload} />;

  return (
    <Screen>
      <T variant="title" role="heading">{studentName(student)}</T>
      <T tone="text-muted" aria-live="polite">{studentSummary(student)}</T>
      {MEALS.map((meal) => (
        <MealCard
          key={meal.value}
          label={meal.label}
          items={items.filter((item) => item.meal === meal.value)}
          onOpen={(item) => router.push({ pathname: '/porcao', params: { student: id, itemId: item.id } })}
          onAdd={() => router.push({ pathname: '/buscar', params: { student: id, meal: meal.value } })}
        />
      ))}
      {items.length === 0 && others.length > 0 ? (
        <CopyFrom others={others} studentId={id} onCopied={reload} />
      ) : null}
      <Notice>
        O aluno vê as mudanças na hora, e a mesma sugestão vale para todos os dias. Prescrever dieta é atividade de nutricionista:
        use este espaço só para sugestões gerais.
      </Notice>
    </Screen>
  );
}

function CopyFrom({ others, studentId, onCopied }: { others: Student[]; studentId: string; onCopied: () => Promise<void> }) {
  const { busy, error, run } = useAction();
  return (
    <Card>
      <T variant="strong" role="heading" aria-level={2}>Copiar de outro aluno</T>
      <T tone="text-muted">Depois você ajusta as quantidades.</T>
      {others.map((other) => (
        <Button
          key={other.id}
          label={`${studentName(other)}, ${formatNumber(other.suggestion_kcal!)} kcal`}
          variant="secondary"
          busy={busy}
          onPress={() => run(async () => {
            await data.copySuggestion(other.id, studentId);
            await onCopied();
          })}
        />
      ))}
      <FieldError>{error}</FieldError>
    </Card>
  );
}

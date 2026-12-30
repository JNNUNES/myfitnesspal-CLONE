import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { data } from '../data';
import { errorMessage } from '../lib/errors';
import { useLoad } from '../useLoad';
import { Card, LoadError, Loading, Screen, T } from '../ui/components';
import { studentName, studentSummary } from '../labels';
import { color, size, space } from '../ui/theme';

export default function Students() {
  const { value: students, error, reload } = useLoad(() => data.getStudents(), []);
  if (error) return <LoadError message={errorMessage(error)} onRetry={reload} />;
  if (!students) return <Loading />;
  return (
    <Screen>
      <T tone="text-muted">
        {students.length > 0
          ? 'Toque em um aluno para montar a sugestão de alimentação dele.'
          : 'Você não tem alunos ativos. O vínculo é feito no app de treinos.'}
      </T>
      {students.length > 0 ? (
        <Card>
          {students.map((student) => (
            <Pressable
              key={student.id}
              role="button"
              aria-label={`${studentName(student)}. ${studentSummary(student)}`}
              onPress={() => router.push({ pathname: '/sugestao', params: { student: student.id } })}
              style={styles.row}
            >
              <T variant="strong">{studentName(student)}</T>
              <T variant="sm" tone="text-muted">{studentSummary(student)}</T>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: size.touch, justifyContent: 'center', paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: color.border },
});

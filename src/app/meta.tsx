import { router, useLocalSearchParams } from 'expo-router';
import { data } from '../data';
import { goalFor } from '../lib/diary';
import { errorMessage } from '../lib/errors';
import { today } from '../lib/format';
import { useLoad } from '../useLoad';
import { LoadError, Loading } from '../ui/components';
import { GoalWizard } from '../ui/GoalWizard';

export default function EditGoal() {
  const { step } = useLocalSearchParams<{ step?: string }>();
  const { value, error, reload } = useLoad(async () => {
    const [profile, goals, weights] = await Promise.all([data.getProfile(), data.getGoals(), data.getWeights()]);
    const goal = goalFor(goals, today());
    return { saved: profile && goal ? { profile, goal, weightKg: weights.at(-1)?.weight_kg ?? null } : undefined };
  }, []);

  if (error) return <LoadError message={errorMessage(error)} onRetry={reload} />;
  if (!value) return <Loading />;
  return <GoalWizard saved={value.saved} startAtGoal={step !== 'dados'} onSaved={() => router.dismissTo('/conta')} />;
}

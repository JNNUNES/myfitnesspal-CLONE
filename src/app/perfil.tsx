import { useSession } from '../session';
import { GoalWizard } from '../ui/GoalWizard';

export default function Onboarding() {
  const { refresh } = useSession();
  return <GoalWizard onSaved={refresh} />;
}

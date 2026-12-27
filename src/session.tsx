import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import { data } from './data';

type Status = 'loading' | 'error' | 'out' | 'onboarding' | 'ready';

const SessionContext = createContext<{ status: Status; refresh: () => Promise<void> }>({
  status: 'loading',
  refresh: async () => {},
});
export const useSession = () => use(SessionContext);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [account, setAccount] = useState<Status>('loading');

  const refresh = useCallback(async () => {
    setAccount('loading');
    try {
      setAccount((await data.getGoals()).length > 0 ? 'ready' : 'onboarding');
    } catch {
      setAccount('error');
    }
  }, []);

  useEffect(() => data.onSession(setSignedIn), []);
  useEffect(() => {
    if (signedIn) refresh();
    else setAccount('loading');
  }, [signedIn, refresh]);

  const status = signedIn === null ? 'loading' : signedIn ? account : 'out';
  return <SessionContext value={{ status, refresh }}>{children}</SessionContext>;
}

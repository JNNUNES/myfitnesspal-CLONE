import { useState } from 'react';
import { errorMessage } from './lib/errors';

/** Executa uma gravação. Se der certo a tela muda, por isso busy continua ligado. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  return { busy, error, run };
}

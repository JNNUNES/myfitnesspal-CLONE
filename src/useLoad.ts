import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type DependencyList } from 'react';

/** Busca ao abrir a tela e ao voltar a ela. Só o pedido mais recente vale. */
export function useLoad<T>(load: () => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<{ value?: T; error?: unknown }>({});
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const call = ++latest.current;
    try {
      const value = await load();
      if (call === latest.current) setState({ value });
    } catch (error) {
      if (call === latest.current) setState({ error });
    }
  }, deps);

  useFocusEffect(
    useCallback(() => {
      reload();
      return () => void latest.current++;
    }, [reload]),
  );

  return { ...state, reload };
}

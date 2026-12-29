import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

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

  // useFocusEffect perde o aviso de foco nas abas quando o app chega nelas pelo cadastro
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    reload();
    return () => void latest.current++;
  }, [focused, reload]);

  return { ...state, reload };
}

import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { isDemo } from '../data';
import { SessionProvider, useSession } from '../session';
import { LoadError, Loading } from '../ui/components';
import { color } from '../ui/theme';

if (Platform.OS === 'web') {
  document.documentElement.lang = 'pt-BR';
  document.documentElement.style.colorScheme = 'dark';
}

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: color.accent,
    background: color.bg,
    card: color.bg,
    text: color.text,
    border: color.border,
  },
};

function Routes() {
  const { status, refresh } = useSession();
  if (status === 'loading') return <Loading />;
  if (status === 'error') return <LoadError message="Não foi possível abrir seus dados." onRetry={refresh} />;

  return (
    <Stack screenOptions={{ headerShadowVisible: false }}>
      <Stack.Protected guard={status === 'ready'} redirectTo={status === 'out' ? 'entrar' : 'perfil'}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="buscar" options={{ title: 'Adicionar alimento' }} />
        <Stack.Screen name="porcao" options={{ title: 'Quantidade' }} />
        <Stack.Screen name="alimento" options={{ title: 'Seu alimento' }} />
        <Stack.Screen name="peso" options={{ title: 'Peso' }} />
        <Stack.Screen name="alunos" options={{ title: 'Meus alunos' }} />
        <Stack.Screen name="sugestao" options={{ title: 'Sugestão do aluno' }} />
        <Stack.Screen name="meta" options={{ title: 'Mudar meta' }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'onboarding'} redirectTo="(tabs)">
        <Stack.Screen name="perfil" options={{ title: 'Sua meta' }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'out'} redirectTo="(tabs)">
        <Stack.Screen name="entrar" options={{ title: 'Entrar' }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'out' && !isDemo} redirectTo="entrar">
        <Stack.Screen name="criar-conta" options={{ title: 'Criar conta' }} />
      </Stack.Protected>
      <Stack.Screen name="sobre" options={{ title: 'Privacidade e fontes' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Routes />
      </ThemeProvider>
    </SessionProvider>
  );
}

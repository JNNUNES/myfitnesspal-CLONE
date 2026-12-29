import { router } from 'expo-router';
import { useState } from 'react';
import { data, isDemo } from '../data';
import { errorMessage } from '../lib/errors';
import { Button, Field, FieldError, Notice, Screen, T } from '../ui/components';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!isDemo && (!email.trim() || !password)) return setError('Preencha e-mail e senha.');
    setBusy(true);
    setError(undefined);
    try {
      await data.signIn(email.trim(), password);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <T variant="title" role="heading">Saiba quanto ainda cabe no seu dia</T>
      <T tone="text-muted">Registre o que comeu e acompanhe calorias, carboidratos, proteínas e gorduras.</T>
      {isDemo ? (
        <>
          <Notice tone="info">
            Modo demonstração: não precisa de conta. Seus dados ficam só neste aparelho.
          </Notice>
          <Button label="Experimentar" onPress={submit} busy={busy} />
        </>
      ) : (
        <>
          <Field
            label="E-mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
          <Field
            label="Senha"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            onSubmitEditing={submit}
          />
          <FieldError>{error}</FieldError>
          <Button label="Entrar" onPress={submit} busy={busy} />
          <Button label="Criar uma conta" variant="quiet" onPress={() => router.push('/criar-conta')} />
        </>
      )}
      <Button label="Privacidade e fontes" variant="quiet" onPress={() => router.push('/sobre')} />
    </Screen>
  );
}

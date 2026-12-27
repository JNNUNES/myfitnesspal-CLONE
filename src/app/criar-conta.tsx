import { useState } from 'react';
import { data } from '../data';
import { errorMessage } from '../lib/errors';
import { Button, Field, FieldError, Screen, T } from '../ui/components';

const MIN_PASSWORD = 8;

export default function SignUp() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(false);

  async function submit() {
    if (!email.includes('@')) return setError('Informe um e-mail válido.');
    if (password.length < MIN_PASSWORD) return setError(`A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`);
    setBusy(true);
    setError(undefined);
    try {
      setConfirmEmail(!(await data.signUp(email.trim(), password)));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (confirmEmail) {
    return (
      <Screen>
        <T variant="title" role="heading">Confirme seu e-mail</T>
        <T>Se {email.trim()} ainda não tiver conta, você vai receber um link. Depois de confirmar, volte e entre.</T>
      </Screen>
    );
  }

  return (
    <Screen>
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
        autoComplete="new-password"
        placeholder={`Pelo menos ${MIN_PASSWORD} caracteres`}
        onSubmitEditing={submit}
      />
      <FieldError>{error}</FieldError>
      <Button label="Criar conta" onPress={submit} busy={busy} />
    </Screen>
  );
}

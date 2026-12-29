const BY_CODE: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail antes de entrar. Veja a mensagem que enviamos.',
  user_already_exists: 'Já existe uma conta com este e-mail.',
  email_address_not_authorized: 'Por enquanto, só e-mails autorizados podem criar conta.',
  email_exists: 'Já existe uma conta com este e-mail.',
  weak_password: 'Escolha uma senha mais forte.',
  email_address_invalid: 'Este e-mail não é válido.',
  over_email_send_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
  over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
};

export function errorMessage(error: unknown): string {
  const { code = '', name = '', message = '' } = (error ?? {}) as { code?: string; name?: string; message?: string };
  if (BY_CODE[code]) return BY_CODE[code];
  if (name === 'AuthRetryableFetchError' || /failed to fetch|network request failed|load failed/i.test(message)) {
    return 'Sem conexão. Verifique a internet e tente de novo.';
  }
  return 'Algo deu errado. Tente de novo.';
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Dia no fuso do aparelho. toISOString() usaria UTC e trocaria o dia à noite. */
export function toLocalDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const today = () => toLocalDate(new Date());

export function addDays(day: string, amount: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return toLocalDate(new Date(y, m - 1, d + amount));
}

export function formatDate(day: string): string {
  return day.split('-').reverse().join('/');
}

export function dayLabel(day: string, now: string): string {
  if (day === now) return 'Hoje';
  if (day === addDays(now, -1)) return 'Ontem';
  if (day === addDays(now, 1)) return 'Amanhã';
  return formatDate(day);
}

export function parseNumber(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}

export function parseDate(text: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const day = `${match[3]}-${match[2]}-${match[1]}`;
  // Uma data impossível, como 31/02, muda ao passar pelo calendário
  return addDays(day, 0) === day ? day : null;
}

export const formatNumber = (n: number, digits = 0) =>
  n.toLocaleString('pt-BR', { maximumFractionDigits: digits });

/** Texto para um campo de formulário: vírgula decimal, sem separador de milhar. */
export const inputNumber = (n: number) => String(n).replace('.', ',');

export function maskDate(text: string) {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

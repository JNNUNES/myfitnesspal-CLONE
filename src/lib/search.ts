type Searchable = { name: string; search_terms: string | null; popular: boolean };

const IGNORED = new Set(['de', 'da', 'do', 'das', 'dos']);

const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Mesma regra de diario.search_foods no banco; tests/db.test.ts compara as duas. */
export function searchFoods<F extends Searchable>(foods: F[], query: string, limit = 50): F[] {
  const words = plain(query)
    .split(' ')
    .filter((word) => word && !IGNORED.has(word))
    .map((word) => word.replace(/(...)s$/, '$1'));
  if (words.length === 0) return [];

  return foods
    .map((food) => ({ food, text: ` ${plain(`${food.name} ${food.search_terms ?? ''}`)}` }))
    .filter(({ text }) => words.every((word) => text.includes(` ${word}`)))
    .map(({ food, text }) => ({
      food,
      // A palavra inteira vem antes do começo: "maçã" não pode trazer "macarrão" primeiro
      rank: [
        !`${text} `.startsWith(` ${words[0]} `),
        !text.startsWith(` ${words[0]}`),
        !food.popular,
        / cr(u|ua|us|uas)( |$)/.test(text),
        food.name.length,
      ].map(Number),
    }))
    .sort((a, b) => {
      const i = a.rank.findIndex((value, at) => value !== b.rank[at]);
      return i >= 0 ? a.rank[i] - b.rank[i] : a.food.name < b.food.name ? -1 : 1;
    })
    .slice(0, limit)
    .map(({ food }) => food);
}

// Junta a TACO e o complemento em um só cadastro, para o banco e para o modo de demonstração.
// Uso: npm run alimentos
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const at = (path: string) => new URL(`../${path}`, import.meta.url);
const JSON_FILE = 'src/data/foods.json';
const SQL_FILE = 'supabase/migrations/20261227000100_alimentos.sql';
const NUTRIENTS = { energia_kcal: 910, carboidrato_g: 100, proteina_g: 100, lipideos_g: 100 };
const TRACE = 0.00001;

function readCsv(path: string): Record<string, string>[] {
  const [header, ...rows] = readFileSync(at(path), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((line) =>
    [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1]?.replaceAll('""', '"') ?? m[2]).trim()),
  );
  return rows.map((row) => {
    if (row.length !== header.length) throw new Error(`${path}: linha com colunas a mais ou a menos: ${row}`);
    return Object.fromEntries(header.map((column, i) => [column, row[i]]));
  });
}

/** Devolve null se faltar algum valor: ausente não é zero. */
function nutrients(row: Record<string, string>): number[] | null {
  // Óleo puro: a TACO deixa carboidrato e proteína em branco por não se aplicarem
  const pureFat = Number(row.lipideos_g) === 100;
  const values = Object.entries(NUTRIENTS).map(([column, max]) => {
    if (!row[column]) return pureFat ? 0 : NaN;
    let value = Number(row[column]);
    // Na TACO o carboidrato é calculado por diferença e pode sobrar um resto negativo
    if (value === TRACE || (column === 'carboidrato_g' && value < 0 && value > -0.05)) value = 0;
    if (!(value >= 0 && value <= max)) throw new Error(`${row.descricao}: ${column} = ${row[column]}`);
    return Number(value.toFixed(2));
  });
  return values.some(Number.isNaN) ? null : values;
}

const tidyName = (name: string) =>
  name
    .replace(/\s+/g, ' ')
    .replace('Lingüiça', 'Linguiça')
    .replace('mingnon', 'mignon')
    .replace('/10minutos', '')
    .replace('pilsen 2', 'pilsen')
    .replace('congelado,cozido', 'congelado, cozido');

const sqlText = (value: string | null) => (value === null ? 'null' : `'${value.replaceAll("'", "''")}'`);

export function build() {
  const taco = readCsv('dados/taco_composicao.csv');
  const extras = readCsv('dados/complemento.csv');
  const originalName = new Map(taco.map((row) => [row.numero_alimento, row.descricao.replace(/\s+/g, ' ')]));
  for (const extra of extras) {
    if (extra.source === 'taco' && originalName.get(extra.source_ref) !== extra.nome_conferencia) {
      throw new Error(`complemento.csv: ${extra.source_ref} não é ${extra.nome_conferencia}`);
    }
  }
  const extraOf = new Map(extras.filter((e) => e.source === 'taco').map((e) => [e.source_ref, e]));

  const toFood = (source: string, ref: string, name: string, values: number[], extra?: Record<string, string>) => ({
    id: `${source}-${ref}`,
    name,
    kcal_100g: values[0],
    carbs_100g: values[1],
    protein_100g: values[2],
    fat_100g: values[3],
    portion_label: extra?.portion_label || null,
    portion_grams: extra?.portion_grams ? Number(extra.portion_grams) : null,
    search_terms: extra?.search_terms || null,
    popular: extra?.popular === 'sim',
  });

  const foods = [
    ...taco.flatMap((row) => {
      const values = nutrients(row);
      return values ? [toFood('taco', row.numero_alimento, tidyName(row.descricao), values, extraOf.get(row.numero_alimento))] : [];
    }),
    ...extras
      .filter((e) => e.source === 'usda')
      .map((e) => toFood('usda', e.source_ref, e.nome_conferencia, [e.kcal_100g, e.carbs_100g, e.protein_100g, e.fat_100g].map(Number), e)),
  ];

  const columns = ['name', 'kcal_100g', 'carbs_100g', 'protein_100g', 'fat_100g', 'portion_label', 'portion_grams', 'search_terms', 'popular'] as const;
  const rows = foods.map((food) => {
    const [source, ref] = food.id.split('-');
    const values = columns.map((c) => (typeof food[c] === 'string' || food[c] === null ? sqlText(food[c]) : String(food[c])));
    return `  (null, '${source}', '${ref}', ${values.join(', ')})`;
  });
  const sql = `-- Gerado por scripts/gerar-alimentos.ts; não editar à mão. Fontes em dados/LEIA-ME.md.
-- owner_id é null explícito: o padrão da coluna é auth.uid().
insert into diario.foods
  (owner_id, source, source_ref, ${columns.join(', ')})
values
${rows.join(',\n')}
on conflict (source, source_ref) do update set
${columns.map((c) => `  ${c} = excluded.${c}`).join(',\n')};
`;
  return { sql, json: `[\n${foods.map((food) => JSON.stringify(food)).join(',\n')}\n]\n` };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { sql, json } = build();
  writeFileSync(at(SQL_FILE), sql);
  writeFileSync(at(JSON_FILE), json);
}

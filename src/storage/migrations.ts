import { SCHEMA_VERSION } from './schema';

type Raw = Record<string, unknown>;

/**
 * Migraciones entre versiones del esquema. Cada función transforma los datos de la
 * versión N a la versión N + 1. Después de migrar, sanitizeSave valida el resultado.
 */
const MIGRATIONS: Record<number, (d: Raw) => Raw> = {
  // v1 (prototipo): monedas y apodo en la raíz, idioma como `lang`.
  1: (d) => {
    const out: Raw = { ...d };
    out.wallet = { coins: d.coins ?? 0, gems: d.gems ?? 0, totalEarned: d.coins ?? 0 };
    out.profile = { nickname: d.nickname ?? '', character: d.character ?? 'explorer' };
    const settings = (typeof d.settings === 'object' && d.settings) || {};
    out.settings = { ...(settings as Raw), language: d.lang ?? (settings as Raw).language };
    delete out.coins;
    delete out.gems;
    delete out.nickname;
    delete out.character;
    delete out.lang;
    out.schemaVersion = 2;
    return out;
  },
  // v2 → v3 (Number Talks): progresión concreto-visual-simbólico, errores frecuentes, hechos de
  // las tablas y misión diaria. No se pierde nada: monedas, mundos, historial y ajustes se conservan.
  2: (d) => {
    const out: Raw = { ...d };
    const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
    if (isObj(d.skills)) {
      const skills: Raw = {};
      // Las habilidades que ya existían trabajan con símbolos: se marcan en la etapa simbólica.
      for (const [k, v] of Object.entries(d.skills)) skills[k] = isObj(v) ? { ...v, stage: 2 } : v;
      out.skills = skills;
    }
    if (!isObj(d.errorTags)) out.errorTags = {};
    if (!isObj(d.facts)) out.facts = {};
    if (!isObj(d.quest)) out.quest = { lastDay: null, streak: 0, completed: 0 };
    // Retos en inglés británico con ayuda en español, salvo que el adulto ya hubiera elegido un idioma.
    if (isObj(d.settings)) {
      const s = d.settings;
      if ((s.challengeLanguage === undefined || s.challengeLanguage === 'ui') && s.language !== 'en-GB') {
        out.settings = { ...s, challengeLanguage: 'en-GB' };
      }
    }
    out.schemaVersion = 3;
    return out;
  },
};

export class MigrationError extends Error {}

export function migrate(input: unknown): Raw {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new MigrationError('notObject');
  }
  let data = { ...(input as Raw) };
  let version = typeof data.schemaVersion === 'number' ? data.schemaVersion : 1;
  if (!Number.isInteger(version) || version < 1) throw new MigrationError('badVersion');
  if (version > SCHEMA_VERSION) throw new MigrationError('newerVersion');
  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new MigrationError(`missingMigration:${version}`);
    data = step(data);
    version += 1;
    data.schemaVersion = version;
  }
  return data;
}

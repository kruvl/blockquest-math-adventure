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

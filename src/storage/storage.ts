import { migrate } from './migrations';
import { defaultSave, sanitizeSave, type SaveData } from './schema';

export const SAVE_KEY = 'blockquest.save';
export const BACKUP_KEY = 'blockquest.save.backup';
export const CORRUPT_KEY = 'blockquest.save.corrupt';
export const EXPORT_MARKER = 'blockquest-math-adventure';

/** Interfaz mínima de almacenamiento (permite probar sin navegador). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStore implements KeyValueStore {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

/** Devuelve localStorage si funciona; si no (modo privado, bloqueado), memoria. */
export function detectStore(): { store: KeyValueStore; persistent: boolean } {
  try {
    const ls = globalThis.localStorage;
    const probe = '__bq_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return { store: ls, persistent: true };
  } catch {
    return { store: new MemoryStore(), persistent: false };
  }
}

export interface LoadResult {
  data: SaveData;
  /** 'new' sin datos previos, 'loaded' correcto, 'recovered' desde copia, 'reset' datos dañados. */
  status: 'new' | 'loaded' | 'recovered' | 'reset';
}

function tryParse(text: string | null): SaveData | null {
  if (!text) return null;
  try {
    return sanitizeSave(migrate(JSON.parse(text)));
  } catch {
    return null;
  }
}

/** Carga el progreso con recuperación ante errores. */
export function loadSave(store: KeyValueStore): LoadResult {
  let main: string | null;
  try {
    main = store.getItem(SAVE_KEY);
  } catch {
    return { data: defaultSave(), status: 'reset' };
  }
  if (main === null) return { data: defaultSave(), status: 'new' };
  const parsed = tryParse(main);
  if (parsed) return { data: parsed, status: 'loaded' };
  // El archivo principal está dañado: se conserva para diagnóstico y se intenta la copia.
  try {
    store.setItem(CORRUPT_KEY, main.slice(0, 200_000));
  } catch {
    /* sin espacio: se ignora */
  }
  const backup = tryParse(store.getItem(BACKUP_KEY));
  if (backup) return { data: backup, status: 'recovered' };
  return { data: defaultSave(), status: 'reset' };
}

/** Guarda el progreso. Mantiene una copia de seguridad del último guardado válido. */
export function writeSave(store: KeyValueStore, data: SaveData): boolean {
  try {
    const previous = store.getItem(SAVE_KEY);
    data.updatedAt = Date.now();
    const text = JSON.stringify(data);
    store.setItem(SAVE_KEY, text);
    if (previous && previous !== text) store.setItem(BACKUP_KEY, previous);
    return true;
  } catch {
    // Cuota llena: se recorta el historial y se reintenta una vez.
    try {
      data.history = data.history.slice(-200);
      store.setItem(SAVE_KEY, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
}

export function clearSave(store: KeyValueStore): void {
  store.removeItem(SAVE_KEY);
  store.removeItem(BACKUP_KEY);
}

/** Texto JSON para transferir el progreso a otro computador. */
export function exportSave(data: SaveData): string {
  return JSON.stringify({ app: EXPORT_MARKER, exportedAt: new Date().toISOString(), data }, null, 2);
}

export type ImportResult =
  | { ok: true; data: SaveData }
  | { ok: false; error: 'tooLarge' | 'notJson' | 'notBlockquest' | 'newerVersion' | 'invalid' };

/** Lee un archivo exportado. Valida el formato antes de aceptarlo. */
export function parseImport(text: string): ImportResult {
  if (text.length > 2_000_000) return { ok: false, error: 'tooLarge' };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'notJson' };
  }
  if (typeof json !== 'object' || json === null) return { ok: false, error: 'notBlockquest' };
  const wrapper = json as Record<string, unknown>;
  if (wrapper.app !== EXPORT_MARKER || typeof wrapper.data !== 'object' || wrapper.data === null) {
    return { ok: false, error: 'notBlockquest' };
  }
  try {
    return { ok: true, data: sanitizeSave(migrate(wrapper.data)) };
  } catch (e) {
    if (e instanceof Error && e.message === 'newerVersion') return { ok: false, error: 'newerVersion' };
    return { ok: false, error: 'invalid' };
  }
}

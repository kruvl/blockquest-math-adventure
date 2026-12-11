import type { Language } from '../storage/schema';
import { enGB } from './en-GB';
import { esCO, type TranslationKey } from './es-CO';

/**
 * Internacionalización. La lógica del juego es única; solo cambian los textos.
 * Para añadir un idioma: crear un archivo con las mismas claves y registrarlo aquí.
 */
const DICTS: Record<Language, Record<TranslationKey, string>> = {
  'es-CO': esCO,
  'en-GB': enGB,
};

let uiLang: Language = 'es-CO';
let challengeLang: Language = 'es-CO';

export type Params = Record<string, string | number>;

function format(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

function lookup(lang: Language, key: string): string {
  const dict = DICTS[lang] as Record<string, string>;
  return dict[key] ?? (esCO as Record<string, string>)[key] ?? key;
}

/** Texto de la interfaz. */
export function t(key: TranslationKey | string, params?: Params): string {
  return format(lookup(uiLang, key), params);
}

/** Texto en un idioma concreto (p. ej. la ayuda en español de un reto en inglés). */
export function tIn(lang: Language, key: TranslationKey | string, params?: Params): string {
  return format(lookup(lang, key), params);
}

/** Texto de un reto matemático (puede estar en otro idioma para practicar vocabulario). */
export function tc(key: TranslationKey | string, params?: Params): string {
  return format(lookup(challengeLang, key), params);
}

export function setLanguage(lang: Language, challenge: 'ui' | Language = 'ui'): void {
  uiLang = lang;
  challengeLang = challenge === 'ui' ? lang : challenge;
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export function getLanguage(): Language {
  return uiLang;
}

export function getChallengeLanguage(): Language {
  return challengeLang;
}

export function hasKey(key: string): boolean {
  return key in esCO;
}

export { esCO, enGB };
export type { TranslationKey };

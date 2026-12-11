/**
 * Catálogo de personajes, accesorios de la tienda y recompensas.
 * Todo es virtual: no hay compras con dinero real ni premios aleatorios.
 */

export type CharacterId = 'explorer' | 'pirate' | 'astronaut' | 'builder' | 'robot';
export const CHARACTER_IDS: readonly CharacterId[] = ['explorer', 'pirate', 'astronaut', 'builder', 'robot'];

export type WorldId = 'w1' | 'w2' | 'w3' | 'w4' | 'w5';
export const WORLD_IDS: readonly WorldId[] = ['w1', 'w2', 'w3', 'w4', 'w5'];

/** Condición para desbloquear un personaje, ligada al progreso académico. */
export type UnlockRule =
  { type: 'free' } | { type: 'worldCompleted'; world: WorldId } | { type: 'exercises'; count: number };

export interface CharacterDef {
  id: CharacterId;
  unlock: UnlockRule;
  /** Colores base: camiseta, pantalón, piel/cabeza, detalle. */
  colors: { shirt: string; pants: string; head: string; accent: string };
  /** Accesorio incluido por defecto. */
  hat: HatId | null;
}

export type HatId = 'explorerHat' | 'pirateHat' | 'astroHelmet' | 'builderHelmet' | 'crown' | 'robotAntenna';
export type BackId = 'backpack' | 'jetpack' | 'cape';

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  explorer: {
    id: 'explorer',
    unlock: { type: 'free' },
    colors: { shirt: '#22C55E', pants: '#92400E', head: '#F5C79E', accent: '#FBBF24' },
    hat: 'explorerHat',
  },
  pirate: {
    id: 'pirate',
    unlock: { type: 'worldCompleted', world: 'w1' },
    colors: { shirt: '#F8FAFC', pants: '#1E3A8A', head: '#E8B48A', accent: '#DC2626' },
    hat: 'pirateHat',
  },
  builder: {
    id: 'builder',
    unlock: { type: 'worldCompleted', world: 'w2' },
    colors: { shirt: '#F97316', pants: '#334155', head: '#C68B5E', accent: '#FBBF24' },
    hat: 'builderHelmet',
  },
  astronaut: {
    id: 'astronaut',
    unlock: { type: 'worldCompleted', world: 'w3' },
    colors: { shirt: '#E2E8F0', pants: '#CBD5E1', head: '#F1D3B3', accent: '#3B82F6' },
    hat: 'astroHelmet',
  },
  robot: {
    id: 'robot',
    unlock: { type: 'exercises', count: 40 },
    colors: { shirt: '#94A3B8', pants: '#475569', head: '#CBD5E1', accent: '#14B8A6' },
    hat: 'robotAntenna',
  },
};

export type ShopCategory = 'hat' | 'back' | 'shirtColor' | 'pantsColor' | 'suit';

export interface ShopItem {
  id: string;
  category: ShopCategory;
  price: number;
  /** Valor visual: id del sombrero/mochila o color hexadecimal. */
  value: string;
}

/** Los accesorios son estéticos: no cambian la dificultad ni dan ventajas académicas. */
export const SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'hat_pirate', category: 'hat', price: 60, value: 'pirateHat' },
  { id: 'hat_astro', category: 'hat', price: 120, value: 'astroHelmet' },
  { id: 'hat_builder', category: 'hat', price: 80, value: 'builderHelmet' },
  { id: 'hat_crown', category: 'hat', price: 200, value: 'crown' },
  { id: 'hat_explorer', category: 'hat', price: 40, value: 'explorerHat' },
  { id: 'back_backpack', category: 'back', price: 70, value: 'backpack' },
  { id: 'back_jetpack', category: 'back', price: 150, value: 'jetpack' },
  { id: 'back_cape', category: 'back', price: 110, value: 'cape' },
  { id: 'suit_robot', category: 'suit', price: 150, value: 'robot' },
  { id: 'shirt_blue', category: 'shirtColor', price: 30, value: '#3B82F6' },
  { id: 'shirt_violet', category: 'shirtColor', price: 30, value: '#8B5CF6' },
  { id: 'shirt_teal', category: 'shirtColor', price: 30, value: '#14B8A6' },
  { id: 'shirt_red', category: 'shirtColor', price: 30, value: '#EF4444' },
  { id: 'shirt_gold', category: 'shirtColor', price: 45, value: '#FBBF24' },
  { id: 'pants_navy', category: 'pantsColor', price: 25, value: '#172554' },
  { id: 'pants_green', category: 'pantsColor', price: 25, value: '#15803D' },
  { id: 'pants_purple', category: 'pantsColor', price: 25, value: '#6D28D9' },
];

export function shopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}

/** Economía interna (monedas virtuales). Nunca se descuentan monedas por errores ni pistas. */
export const REWARDS = {
  operation: 10,
  portal: 30,
  mission: 50,
  world: 100,
  gem: 1,
  /** Misión diaria Number Talk (una vez al día). */
  quest: 60,
  /** Extra por perseverar: resolver un reto después de equivocarse, sin ver la solución. */
  perseverance: 3,
} as const;

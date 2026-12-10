import { shopItem, type ShopItem } from '../game/catalog';
import { LIMITS, type SaveData } from '../storage/schema';

/**
 * Entrega una recompensa una sola vez por clave. Si la clave ya existe (doble clic,
 * recarga o evento duplicado), no se entrega de nuevo. Devuelve true si se entregó.
 */
export function grantOnce(save: SaveData, key: string, coins: number, gems = 0): boolean {
  if (save.ledger.includes(key)) return false;
  save.ledger.push(key);
  if (save.ledger.length > LIMITS.ledger) {
    // Se conservan siempre los hitos (misiones, mundos, gemas); se recortan claves de ejercicios antiguos.
    const milestones = save.ledger.filter((k) => !k.startsWith('ex:'));
    const exercises = save.ledger.filter((k) => k.startsWith('ex:')).slice(-(LIMITS.ledger - milestones.length));
    save.ledger = [...milestones, ...exercises];
  }
  save.wallet.coins += Math.max(0, Math.round(coins));
  save.wallet.totalEarned += Math.max(0, Math.round(coins));
  save.wallet.gems += Math.max(0, Math.round(gems));
  return true;
}

export type PurchaseResult = 'ok' | 'owned' | 'insufficient' | 'unknown';

/** Compra un accesorio con monedas virtuales. No hay ninguna conexión con pagos reales. */
export function purchase(save: SaveData, itemId: string): PurchaseResult {
  const item: ShopItem | undefined = shopItem(itemId);
  if (!item) return 'unknown';
  if (save.inventory.includes(item.id)) return 'owned';
  if (save.wallet.coins < item.price) return 'insufficient';
  save.wallet.coins -= item.price;
  save.inventory.push(item.id);
  return 'ok';
}

/** Equipa o quita un accesorio comprado. */
export function toggleEquip(save: SaveData, itemId: string): boolean {
  const item = shopItem(itemId);
  if (!item || !save.inventory.includes(item.id)) return false;
  const o = save.profile.outfit;
  const slot =
    item.category === 'hat'
      ? 'hat'
      : item.category === 'back'
        ? 'back'
        : item.category === 'suit'
          ? 'suit'
          : item.category === 'shirtColor'
            ? 'shirt'
            : 'pants';
  o[slot] = o[slot] === item.id ? null : item.id;
  return true;
}

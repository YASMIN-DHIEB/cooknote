import { zustandStorage } from './storage';
import { useFavoritesStore } from './useFavoritesStore';

type FavoritesByUser = Record<string, string[]>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readState(raw: string | null, expectedVersion?: number): Record<string, unknown> | undefined {
  if (raw === null) return undefined;
  const parsed: unknown = JSON.parse(raw);
  if (expectedVersion !== undefined && (!isRecord(parsed) || parsed.version !== expectedVersion)) {
    throw new Error('The saved favorites version is not supported.');
  }
  return isRecord(parsed) && isRecord(parsed.state) ? parsed.state : undefined;
}

// Salvage valid IDs from legacy records without modifying the original record.
function readLegacyFavorites(value: unknown): FavoritesByUser {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([userId, ids]) => {
    if (!userId || !Array.isArray(ids)) return [];
    const validIds = ids.filter((id): id is string => typeof id === 'string' && id.length > 0);
    return [[userId, [...new Set(validIds)]]];
  }));
}

// Refuse to overwrite an unrecognized destination, even if some IDs look valid.
function readDestination(value: unknown): FavoritesByUser {
  if (!isRecord(value) || Object.entries(value).some(([userId, ids]) =>
    !userId || !Array.isArray(ids) || ids.some(id => typeof id !== 'string' || !id.length),
  )) throw new Error('The saved favorites record is invalid.');
  return readLegacyFavorites(value);
}

let migration: Promise<void> | undefined;

async function migrate(): Promise<void> {
  const rawDestination = await zustandStorage.getItem('favorites');
  const destination = readState(rawDestination, 1);
  if (rawDestination !== null && !destination) throw new Error('The saved favorites record is invalid.');
  const existing = destination ? readDestination(destination.favoritesByUser) : {};

  if (destination?.legacyFavoritesMigrated === true) {
    // A previous write may have succeeded even if rehydration failed.
    if (!useFavoritesStore.getState().legacyFavoritesMigrated) {
      await useFavoritesStore.persist.rehydrate();
      if (!useFavoritesStore.persist.hasHydrated() || !useFavoritesStore.getState().legacyFavoritesMigrated) {
        throw new Error('Could not restore migrated favorites.');
      }
    }
    return;
  }

  const rawLegacy = await zustandStorage.getItem('recipes');
  let legacyState: Record<string, unknown> | undefined;
  try {
    legacyState = readState(rawLegacy);
  } catch {
    // Leave an unreadable legacy record untouched. Store hydration handles its own errors.
    legacyState = undefined;
  }
  const legacy = readLegacyFavorites(legacyState?.favoritesByUser);
  const ownIds = (record: FavoritesByUser, userId: string): string[] =>
    Object.prototype.hasOwnProperty.call(record, userId) ? record[userId] ?? [] : [];
  const merged: FavoritesByUser = Object.fromEntries(
    [...new Set([...Object.keys(existing), ...Object.keys(legacy)])].map(userId => [
      userId, [...new Set([...ownIds(existing, userId), ...ownIds(legacy, userId)])],
    ]),
  );
  const saved = JSON.stringify({ state: { favoritesByUser: merged, legacyFavoritesMigrated: true }, version: 1 });
  // Write and verify the destination before allowing navigation. Never delete the legacy record.
  await zustandStorage.setItem('favorites', saved);
  if (await zustandStorage.getItem('favorites') !== saved) throw new Error('Could not verify saved favorites.');
  await useFavoritesStore.persist.rehydrate();
  if (!useFavoritesStore.persist.hasHydrated() || !useFavoritesStore.getState().legacyFavoritesMigrated) {
    throw new Error('Could not restore migrated favorites.');
  }
}

/** Coalesce concurrent gate mounts and allow a failed migration to be retried. */
export function migrateLegacyFavorites(): Promise<void> {
  if (!migration) {
    migration = migrate().finally(() => { migration = undefined; });
  }
  return migration;
}

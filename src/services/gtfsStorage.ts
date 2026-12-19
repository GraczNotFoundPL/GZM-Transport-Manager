import { BusStop } from '../types/transit';

const DB_NAME = 'dyspozytor_gtfs_db';
const STORE_NAME = 'stops_store';
const KEY_CURRENT = 'gzm_gtfs_stops_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveGtfsStopsToIdb(stops: BusStop[], sourceLabel: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ stops, sourceLabel }, KEY_CURRENT);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback silently if IndexedDB is blocked in private mode
  }
}

export async function loadGtfsStopsFromIdb(): Promise<{ stops: BusStop[]; sourceLabel: string } | null> {
  try {
    const db = await openDb();
    const res = await new Promise<{ stops: BusStop[]; sourceLabel: string } | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(KEY_CURRENT);
      req.onsuccess = () => resolve((req.result as { stops: BusStop[]; sourceLabel: string }) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function clearGtfsStopsFromIdb(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(KEY_CURRENT);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

import type { WorkspaceData } from '../types/whiteboard';
import { createSeedWorkspace } from './boardStore';

const DB_NAME = 'soraboard_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const WORKSPACE_KEY = 'main';
const LOCAL_STORAGE_KEY = 'soraboard_workspace_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function isValidWorkspace(data: unknown): data is WorkspaceData {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<WorkspaceData>;
  return (
    Array.isArray(candidate.folders) &&
    Array.isArray(candidate.boards) &&
    candidate.boards.length > 0 &&
    typeof candidate.activeBoardId === 'string'
  );
}

export async function loadWorkspace(): Promise<WorkspaceData> {
  try {
    const db = await openDb();
    const result = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(WORKSPACE_KEY);
      getReq.onsuccess = () => resolve(getReq.result);
      getReq.onerror = () => reject(getReq.error);
    });
    db.close();
    if (isValidWorkspace(result)) {
      return result;
    }
  } catch {
    // Fall back to localStorage below
  }

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidWorkspace(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to seed data
  }

  const seed = createSeedWorkspace();
  await saveWorkspace(seed);
  return seed;
}

export async function saveWorkspace(data: WorkspaceData): Promise<void> {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues for fallback mirror
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const putReq = store.put(data, WORKSPACE_KEY);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable; localStorage already attempted
  }
}

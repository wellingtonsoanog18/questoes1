import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// CRITICAL: The app will break without firebaseConfig.firestoreDatabaseId
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const;

export type OperationType = (typeof OperationType)[keyof typeof OperationType];

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Test connection on boot as mandated by skill
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline:', error.message);
    }
    return false;
  }
}

/**
 * Recursively strips `undefined`, empty map keys, and nested arrays so Firestore never rejects writes.
 */
export function sanitizeForFirestore(value: any, insideArray = false): any {
  if (value === undefined) {
    return insideArray ? null : undefined;
  }
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      return 0;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => {
      const sanitized = sanitizeForFirestore(item, true);
      // Firestore does not support direct nested arrays (Array inside Array)
      if (Array.isArray(sanitized)) {
        return { items: sanitized };
      }
      return sanitized;
    });
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      const safeKey = k === '' ? '_empty' : k;
      const sanitizedVal = sanitizeForFirestore(v, false);
      if (sanitizedVal !== undefined) {
        out[safeKey] = sanitizedVal;
      }
    }
    return out;
  }
  return String(value);
}

// Helper methods for cross-device User storage
export interface StoredUserAccount {
  username: string;
  password: string;
  profile: any;
  progressoArquivos?: Record<string, {
    fileId: string;
    totalQuestoes: number;
    questoesRespondidas: number;
    indicesRespondidos: number[];
    acertosIndices: number[];
    errosIndices: number[];
    ultimoIndice: number;
    concluido: boolean;
    atualizadoEm: number;
  }>;
}

export async function getFirestoreUser(username: string): Promise<StoredUserAccount | null> {
  const clean = username.trim().toLowerCase();
  const path = `users/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'users', clean));
    if (snap.exists()) {
      return snap.data() as StoredUserAccount;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export async function saveFirestoreUser(user: StoredUserAccount): Promise<void> {
  const clean = user.username.trim().toLowerCase();
  const path = `users/${clean}`;
  try {
    const sanitized = sanitizeForFirestore(user);
    await setDoc(doc(db, 'users', clean), sanitized, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Helper methods for cross-device Uploaded Question Banks (Bancos)
export interface StoredBancoDoc {
  bancoId: string;
  filename: string;
  arquivo_origem: string;
  title: string;
  finalidade: string;
  totalQuestoes: number;
  disciplinas: Array<{ key: string; label: string; count: number }>;
  data: any;
  uploadedBy?: string;
  createdAt?: number;
  updatedAt?: number;
}

const MAX_INLINE_BANCO_BYTES = 600_000; // Safe margin under Firestore's 1MB document limit
const CHUNK_CHAR_SIZE = 450_000;

function normalizeBancoDocId(rawId: string): string {
  const cleaned = rawId
    .replace(/\.json$/i, '')
    .replace(/[^a-zA-Z0-9_.\-]/g, '_')
    .slice(0, 120);
  return cleaned || `banco_${Date.now().toString(36)}`;
}

async function reassembleBancoDoc(rawDoc: any): Promise<StoredBancoDoc> {
  let resolvedData = rawDoc.data || null;

  if (rawDoc.isChunked && rawDoc.bancoId) {
    const chunksPath = `bancos/${rawDoc.bancoId}/chunks`;
    try {
      const chunkSnap = await getDocs(collection(db, 'bancos', rawDoc.bancoId, 'chunks'));
      const parts: Array<{ index: number; payload: string }> = [];
      chunkSnap.forEach((d) => {
        const c = d.data() as { index: number; payload: string };
        parts.push(c);
      });
      parts.sort((a, b) => a.index - b.index);
      const fullStr = parts.map((p) => p.payload).join('');
      if (fullStr) {
        resolvedData = JSON.parse(fullStr);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, chunksPath);
    }
  }

  return {
    bancoId: rawDoc.bancoId,
    filename: rawDoc.filename || `${rawDoc.bancoId}.json`,
    arquivo_origem: rawDoc.arquivo_origem || rawDoc.filename || `${rawDoc.bancoId}.json`,
    title: rawDoc.title || rawDoc.bancoId,
    finalidade: rawDoc.finalidade || 'GERAL',
    totalQuestoes: rawDoc.totalQuestoes || 0,
    disciplinas: Array.isArray(rawDoc.disciplinas) ? rawDoc.disciplinas : [],
    data: resolvedData,
    uploadedBy: rawDoc.uploadedBy,
    createdAt: rawDoc.createdAt,
    updatedAt: rawDoc.updatedAt,
  };
}

export async function listFirestoreBancos(): Promise<StoredBancoDoc[]> {
  const colPath = 'bancos';
  try {
    const snap = await getDocs(collection(db, colPath));
    const docs: StoredBancoDoc[] = [];
    for (const d of snap.docs) {
      const raw = d.data();
      if (!raw || !raw.bancoId) continue;
      docs.push(await reassembleBancoDoc(raw));
    }
    return docs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function getFirestoreBanco(bancoId: string): Promise<StoredBancoDoc | null> {
  const id = normalizeBancoDocId(bancoId);
  const path = `bancos/${id}`;
  try {
    const snap = await getDoc(doc(db, 'bancos', id));
    if (!snap.exists()) return null;
    return await reassembleBancoDoc(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export async function saveFirestoreBanco(banco: StoredBancoDoc): Promise<void> {
  const id = normalizeBancoDocId(banco.bancoId);
  const docPath = `bancos/${id}`;
  const now = Date.now();

  try {
    const sanitizedData = sanitizeForFirestore(banco.data);
    const jsonStr = JSON.stringify(sanitizedData);
    const byteSize = new TextEncoder().encode(jsonStr).length;

    const basePayload = sanitizeForFirestore({
      bancoId: id,
      filename: banco.filename || `${id}.json`,
      arquivo_origem: banco.arquivo_origem || banco.filename || `${id}.json`,
      title: banco.title || id,
      finalidade: banco.finalidade || 'GERAL',
      totalQuestoes: banco.totalQuestoes || 0,
      disciplinas: banco.disciplinas || [],
      uploadedBy: banco.uploadedBy || null,
      createdAt: banco.createdAt || now,
      updatedAt: now,
    });

    if (byteSize <= MAX_INLINE_BANCO_BYTES) {
      await setDoc(doc(db, 'bancos', id), {
        ...basePayload,
        isChunked: false,
        chunkCount: 0,
        data: sanitizedData,
      });

      // Clean up any stale chunks from an older version if they exist
      try {
        const oldChunks = await getDocs(collection(db, 'bancos', id, 'chunks'));
        for (const c of oldChunks.docs) {
          await deleteDoc(c.ref);
        }
      } catch {
        // Ignore cleanup errors when there were no chunks
      }
    } else {
      // Split large JSON payload into chunks in subcollection
      const totalChunks = Math.ceil(jsonStr.length / CHUNK_CHAR_SIZE);
      for (let i = 0; i < totalChunks; i++) {
        const slice = jsonStr.slice(i * CHUNK_CHAR_SIZE, (i + 1) * CHUNK_CHAR_SIZE);
        await setDoc(doc(db, 'bancos', id, 'chunks', `chunk_${i}`), {
          index: i,
          payload: slice,
        });
      }

      await setDoc(doc(db, 'bancos', id), {
        ...basePayload,
        isChunked: true,
        chunkCount: totalChunks,
        data: null,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteFirestoreBanco(bancoId: string): Promise<void> {
  const id = normalizeBancoDocId(bancoId);
  const docPath = `bancos/${id}`;
  try {
    // Delete any chunks first
    try {
      const chunkSnap = await getDocs(collection(db, 'bancos', id, 'chunks'));
      for (const c of chunkSnap.docs) {
        await deleteDoc(c.ref);
      }
    } catch {
      // Subcollection may not exist
    }
    await deleteDoc(doc(db, 'bancos', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

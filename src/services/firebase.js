import { initializeApp, getApps, deleteApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  query,
  orderBy,
} from 'firebase/firestore';

const CONFIG_STORAGE_KEY = 'spendcrew_firebase_config_v1';
const ROOM_STORAGE_KEY = 'spendcrew_room_code_v1';

export function getEnvFirebaseConfig() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) return null;
  return {
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  };
}

export function loadSavedFirebaseConfig() {
  // Check URL invite params first (?room=...&cfg=...)
  try {
    const params = new URLSearchParams(window.location.search);
    const urlCfg = params.get('cfg');
    const urlRoom = params.get('room');
    if (urlRoom) {
      localStorage.setItem(ROOM_STORAGE_KEY, sanitizeRoomCode(urlRoom));
    }
    if (urlCfg) {
      const parsed = JSON.parse(atob(urlCfg));
      if (parsed?.apiKey && parsed?.projectId) {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(parsed));
        return parsed;
      }
    }
  } catch {
    // Ignore invalid URL config
  }

  // Next, check env vars
  const envCfg = getEnvFirebaseConfig();
  if (envCfg) return envCfg;

  // Finally, check localStorage
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.apiKey && parsed?.projectId) return parsed;
  } catch {
    return null;
  }
  return null;
}

export function saveFirebaseConfig(config) {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function clearFirebaseConfig() {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
}

export function sanitizeRoomCode(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
  return cleaned || 'crew-main';
}

export function loadSavedRoomCode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    if (urlRoom) return sanitizeRoomCode(urlRoom);
    const stored = localStorage.getItem(ROOM_STORAGE_KEY);
    if (stored) return sanitizeRoomCode(stored);
  } catch {
    // Fallback
  }
  return sanitizeRoomCode(import.meta.env.VITE_DEFAULT_ROOM_CODE || 'crew-main');
}

export function saveRoomCode(code) {
  localStorage.setItem(ROOM_STORAGE_KEY, sanitizeRoomCode(code));
}

export function buildInviteUrl(roomCode, config) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', sanitizeRoomCode(roomCode));
  // Only embed config in URL if it isn't baked into env vars
  if (config && !getEnvFirebaseConfig()) {
    const minimal = {
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      projectId: config.projectId,
      appId: config.appId || '',
    };
    url.searchParams.set('cfg', btoa(JSON.stringify(minimal)));
  }
  return url.toString();
}

let activeApp = null;
let activeDb = null;

export async function connectFirebase(config) {
  if (!config?.apiKey || !config?.projectId) return null;
  const existing = getApps().find((a) => a.name === 'spendcrew');
  if (existing) {
    try {
      await deleteApp(existing);
    } catch {
      // ignore cleanup error
    }
  }
  activeApp = initializeApp(config, 'spendcrew');
  activeDb = getFirestore(activeApp);
  return activeDb;
}

export function getActiveDb() {
  return activeDb;
}

export function subscribeToRoom(db, roomId, { onMembers, onExpenses, onError }) {
  const safeRoom = sanitizeRoomCode(roomId);
  const membersRef = collection(db, 'rooms', safeRoom, 'members');
  const expensesRef = query(
    collection(db, 'rooms', safeRoom, 'expenses'),
    orderBy('createdAt', 'desc')
  );

  const unsubMembers = onSnapshot(
    membersRef,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      onMembers(list);
    },
    (err) => onError?.(err)
  );

  const unsubExpenses = onSnapshot(
    expensesRef,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onExpenses(list);
    },
    (err) => onError?.(err)
  );

  return () => {
    unsubMembers();
    unsubExpenses();
  };
}

export async function cloudSaveMember(db, roomId, member) {
  const safeRoom = sanitizeRoomCode(roomId);
  const ref = doc(db, 'rooms', safeRoom, 'members', member.id);
  await setDoc(ref, member, { merge: true });
}

export async function cloudDeleteMember(db, roomId, memberId, memberExpenseIds = []) {
  const safeRoom = sanitizeRoomCode(roomId);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'rooms', safeRoom, 'members', memberId));
  memberExpenseIds.forEach((eid) => {
    batch.delete(doc(db, 'rooms', safeRoom, 'expenses', eid));
  });
  await batch.commit();
}

export async function cloudSaveExpense(db, roomId, expense) {
  const safeRoom = sanitizeRoomCode(roomId);
  const ref = doc(db, 'rooms', safeRoom, 'expenses', expense.id);
  await setDoc(ref, expense, { merge: true });
}

export async function cloudDeleteExpense(db, roomId, expenseId) {
  const safeRoom = sanitizeRoomCode(roomId);
  await deleteDoc(doc(db, 'rooms', safeRoom, 'expenses', expenseId));
}

export async function cloudUploadBatch(db, roomId, members, expenses) {
  const safeRoom = sanitizeRoomCode(roomId);
  // Firestore batch limit is 500 writes; chunk safely
  const ops = [
    ...members.map((m) => ({ type: 'member', data: m })),
    ...expenses.map((e) => ({ type: 'expense', data: e })),
  ];
  for (let i = 0; i < ops.length; i += 400) {
    const chunk = ops.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((op) => {
      const col = op.type === 'member' ? 'members' : 'expenses';
      batch.set(doc(db, 'rooms', safeRoom, col, op.data.id), op.data, { merge: true });
    });
    await batch.commit();
  }
}

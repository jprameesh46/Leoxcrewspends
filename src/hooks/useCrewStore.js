import { useState, useEffect, useCallback, useRef } from 'react';
import { createEmptyStore, AVATAR_COLORS, DEFAULT_WALLETS } from '../data/defaults';
import { generateId, toLocalDateKey } from '../utils/calc';
import {
  loadSavedFirebaseConfig,
  saveFirebaseConfig,
  clearFirebaseConfig,
  loadSavedRoomCode,
  saveRoomCode,
  sanitizeRoomCode,
  connectFirebase,
  subscribeToRoom,
  cloudSaveMember,
  cloudDeleteMember,
  cloudSaveExpense,
  cloudDeleteExpense,
  cloudUploadBatch,
  getEnvFirebaseConfig,
} from '../services/firebase';

const LOCAL_DATA_KEY = 'spendcrew_prod_data_v1';
const ACTIVE_MEMBER_KEY = 'spendcrew_active_member_v2';

function normalizeMember(m) {
  return {
    ...m,
    dailyBudget: Number(m.dailyBudget) || 300,
    monthlyBudget: Number(m.monthlyBudget) || 8000,
    pin: m.pin || '',
    hideAmountOnBoard: Boolean(m.hideAmountOnBoard),
    shortcuts: Array.isArray(m.shortcuts) ? m.shortcuts : [],
    shops: Array.isArray(m.shops) ? m.shops : [],
    wallets: {
      upiStarting: Number(m.wallets?.upiStarting ?? DEFAULT_WALLETS.upiStarting),
      cashStarting: Number(m.wallets?.cashStarting ?? DEFAULT_WALLETS.cashStarting),
    },
    goals: Array.isArray(m.goals) ? m.goals : [],
    settlements: Array.isArray(m.settlements) ? m.settlements : [],
  };
}

function readLocalStore() {
  try {
    const raw = localStorage.getItem(LOCAL_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.members) && Array.isArray(parsed.expenses)) {
        return {
          members: parsed.members.map(normalizeMember),
          expenses: parsed.expenses,
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return createEmptyStore();
}

function writeLocalStore(data) {
  try {
    localStorage.setItem(LOCAL_DATA_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function useCrewStore() {
  const [initialLocal] = useState(() => readLocalStore());

  const [members, setMembers] = useState(initialLocal.members);
  const [expenses, setExpenses] = useState(initialLocal.expenses);
  const [activeMemberId, setActiveMemberIdState] = useState(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_MEMBER_KEY);
      if (saved && initialLocal.members.some((m) => m.id === saved)) return saved;
    } catch {
      // ignore
    }
    return '';
  });

  const [firebaseConfig, setFirebaseConfig] = useState(() => loadSavedFirebaseConfig());
  const [roomCode, setRoomCodeState] = useState(() => loadSavedRoomCode());
  const [syncMode, setSyncMode] = useState(() => (loadSavedFirebaseConfig() ? 'connecting' : 'local'));
  const [syncError, setSyncError] = useState('');
  const dbRef = useRef(null);

  const setActiveMemberId = useCallback((id) => {
    setActiveMemberIdState(id);
    try {
      if (id) {
        localStorage.setItem(ACTIVE_MEMBER_KEY, id);
      } else {
        localStorage.removeItem(ACTIVE_MEMBER_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const logoutMember = useCallback(() => {
    setActiveMemberId('');
  }, [setActiveMemberId]);

  // Persist local mode changes & listen for multi-tab updates
  useEffect(() => {
    if (syncMode === 'local') {
      writeLocalStore({ members, expenses });
    }
  }, [members, expenses, syncMode]);

  useEffect(() => {
    if (syncMode !== 'local') return;
    const onStorage = (e) => {
      if (e.key === LOCAL_DATA_KEY && e.newValue) {
        try {
          const next = JSON.parse(e.newValue);
          if (Array.isArray(next.members)) setMembers(next.members.map(normalizeMember));
          if (Array.isArray(next.expenses)) setExpenses(next.expenses);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [syncMode]);

  // Connect to Firebase Firestore whenever firebaseConfig or roomCode changes
  useEffect(() => {
    if (!firebaseConfig) {
      dbRef.current = null;
      return;
    }

    let unsub = null;
    let cancelled = false;

    connectFirebase(firebaseConfig)
      .then((db) => {
        if (cancelled || !db) return;
        dbRef.current = db;
        unsub = subscribeToRoom(db, roomCode, {
          onMembers: (cloudMembers) => {
            if (cancelled) return;
            setSyncMode('cloud');
            setSyncError('');
            setMembers(cloudMembers.map(normalizeMember));
          },
          onExpenses: (cloudExpenses) => {
            if (cancelled) return;
            setExpenses(cloudExpenses);
          },
          onError: (err) => {
            if (cancelled) return;
            setSyncMode('error');
            setSyncError(err?.message || 'Could not connect to Firebase Firestore.');
          },
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setSyncMode('error');
        setSyncError(err?.message || 'Firebase initialization failed.');
      });

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [firebaseConfig, roomCode]);

  const activeMember = members.find((m) => m.id === activeMemberId) || null;
  const effectiveActiveId = activeMember?.id || '';

  // --- Member Helpers ---

  const updateMember = useCallback(
    async (memberId, patch) => {
      const existing = members.find((m) => m.id === memberId);
      if (!existing) return;
      const updated = normalizeMember({ ...existing, ...patch });
      if (syncMode === 'cloud' && dbRef.current) {
        await cloudSaveMember(dbRef.current, roomCode, updated);
      } else {
        setMembers((prev) => prev.map((m) => (m.id === memberId ? updated : m)));
      }
      return updated;
    },
    [members, syncMode, roomCode]
  );

  // --- Expense CRUD ---

  const addExpense = useCallback(
    async (expenseInput) => {
      const isTab = expenseInput.paymentMode === 'Tab';
      const expense = {
        id: generateId('exp'),
        memberId: expenseInput.memberId || effectiveActiveId,
        amount: Number(expenseInput.amount),
        category: expenseInput.category || 'other',
        note: (expenseInput.note || '').trim(),
        place: (expenseInput.place || (isTab ? expenseInput.shopName : '') || '').trim(),
        paymentMode: expenseInput.paymentMode || 'UPI',
        shopId: isTab ? expenseInput.shopId || '' : '',
        shopName: isTab ? (expenseInput.shopName || 'Local Shop').trim() : '',
        tabSettled: isTab ? Boolean(expenseInput.tabSettled) : false,
        date: expenseInput.date,
        time: expenseInput.time,
        createdAt: Date.now(),
      };

      if (syncMode === 'cloud' && dbRef.current) {
        await cloudSaveExpense(dbRef.current, roomCode, expense);
      } else {
        setExpenses((prev) => [expense, ...prev]);
      }
      return expense;
    },
    [effectiveActiveId, syncMode, roomCode]
  );

  const addExpensesBatch = useCallback(
    async (items) => {
      const baseTime = Date.now();
      const created = items.map((item, idx) => {
        const isTab = item.paymentMode === 'Tab';
        return {
          id: generateId(`exp${idx}`),
          memberId: item.memberId || effectiveActiveId,
          amount: Number(item.amount),
          category: item.category || 'other',
          note: (item.note || '').trim(),
          place: (item.place || (isTab ? item.shopName : '') || '').trim(),
          paymentMode: item.paymentMode || 'UPI',
          shopId: isTab ? item.shopId || '' : '',
          shopName: isTab ? (item.shopName || 'Local Shop').trim() : '',
          tabSettled: false,
          date: item.date,
          time: item.time,
          createdAt: baseTime + idx,
        };
      });

      if (syncMode === 'cloud' && dbRef.current) {
        await cloudUploadBatch(dbRef.current, roomCode, [], created);
      } else {
        setExpenses((prev) => [...created.reverse(), ...prev]);
      }
      return created;
    },
    [effectiveActiveId, syncMode, roomCode]
  );

  const updateExpense = useCallback(
    async (expenseId, patch) => {
      const existing = expenses.find((e) => e.id === expenseId);
      if (!existing) return;
      const nextMode = patch.paymentMode ?? existing.paymentMode;
      const isTab = nextMode === 'Tab';
      const updated = {
        ...existing,
        ...patch,
        amount: Number(patch.amount ?? existing.amount),
        shopId: isTab ? patch.shopId ?? existing.shopId ?? '' : '',
        shopName: isTab ? patch.shopName ?? existing.shopName ?? '' : '',
      };

      if (syncMode === 'cloud' && dbRef.current) {
        await cloudSaveExpense(dbRef.current, roomCode, updated);
      } else {
        setExpenses((prev) => prev.map((e) => (e.id === expenseId ? updated : e)));
      }
    },
    [expenses, syncMode, roomCode]
  );

  const deleteExpense = useCallback(
    async (expenseId) => {
      const removed = expenses.find((e) => e.id === expenseId) || null;
      if (syncMode === 'cloud' && dbRef.current) {
        await cloudDeleteExpense(dbRef.current, roomCode, expenseId);
      } else {
        setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
      }
      return removed;
    },
    [expenses, syncMode, roomCode]
  );

  const restoreExpense = useCallback(
    async (expense) => {
      if (!expense) return;
      if (syncMode === 'cloud' && dbRef.current) {
        await cloudSaveExpense(dbRef.current, roomCode, expense);
      } else {
        setExpenses((prev) => [expense, ...prev].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
      }
    },
    [syncMode, roomCode]
  );

  // --- Shop Khata (Month-End Tab) Actions ---

  const addShop = useCallback(
    async ({ name, note = '' }) => {
      if (!activeMember || !name.trim()) return null;
      const shop = { id: generateId('shop'), name: name.trim().slice(0, 36), note: note.trim().slice(0, 60) };
      await updateMember(activeMember.id, { shops: [...(activeMember.shops || []), shop] });
      return shop;
    },
    [activeMember, updateMember]
  );

  const deleteShop = useCallback(
    async (shopId) => {
      if (!activeMember) return;
      await updateMember(activeMember.id, {
        shops: (activeMember.shops || []).filter((s) => s.id !== shopId),
      });
    },
    [activeMember, updateMember]
  );

  const settleShopTab = useCallback(
    async ({ shopId, shopName, amount, paymentMode = 'UPI', settleAll = true, expenseIds = [], note = '' }) => {
      if (!activeMember) return;
      const today = toLocalDateKey(new Date());
      const settlement = {
        id: generateId('stl'),
        shopId,
        shopName,
        amount: Number(amount),
        paymentMode,
        date: today,
        note: note.trim() || (settleAll ? 'Month-end full settlement' : 'Partial tab payment'),
        settledExpenseIds: settleAll ? expenseIds : [],
        createdAt: Date.now(),
      };

      const nextSettlements = [settlement, ...(activeMember.settlements || [])];
      await updateMember(activeMember.id, { settlements: nextSettlements });

      if (settleAll && expenseIds.length > 0) {
        const toUpdate = expenses
          .filter((e) => expenseIds.includes(e.id))
          .map((e) => ({ ...e, tabSettled: true, settledAt: today, settledVia: paymentMode }));

        if (syncMode === 'cloud' && dbRef.current) {
          await cloudUploadBatch(dbRef.current, roomCode, [], toUpdate);
        } else {
          const map = new Map(toUpdate.map((u) => [u.id, u]));
          setExpenses((prev) => prev.map((e) => map.get(e.id) || e));
        }
      }
      return settlement;
    },
    [activeMember, expenses, syncMode, roomCode, updateMember]
  );

  // --- Wallet & Goal Actions ---

  const updateWallets = useCallback(
    async (walletsPatch) => {
      if (!activeMember) return;
      await updateMember(activeMember.id, {
        wallets: {
          ...activeMember.wallets,
          ...walletsPatch,
        },
      });
    },
    [activeMember, updateMember]
  );

  const addGoal = useCallback(
    async ({ title, target, saved = 0, color }) => {
      if (!activeMember || !title.trim() || !Number(target)) return null;
      const goal = {
        id: generateId('goal'),
        title: title.trim().slice(0, 36),
        target: Number(target),
        saved: Math.max(0, Number(saved) || 0),
        color: color || AVATAR_COLORS[(activeMember.goals?.length || 0) % AVATAR_COLORS.length],
      };
      await updateMember(activeMember.id, { goals: [...(activeMember.goals || []), goal] });
      return goal;
    },
    [activeMember, updateMember]
  );

  const contributeGoal = useCallback(
    async (goalId, delta) => {
      if (!activeMember) return;
      const next = (activeMember.goals || []).map((g) =>
        g.id === goalId ? { ...g, saved: Math.max(0, Math.round((Number(g.saved || 0) + Number(delta)) * 100) / 100) } : g
      );
      await updateMember(activeMember.id, { goals: next });
    },
    [activeMember, updateMember]
  );

  const deleteGoal = useCallback(
    async (goalId) => {
      if (!activeMember) return;
      await updateMember(activeMember.id, {
        goals: (activeMember.goals || []).filter((g) => g.id !== goalId),
      });
    },
    [activeMember, updateMember]
  );

  // --- Crew Member CRUD ---

  const addMember = useCallback(
    async ({
      name,
      color,
      dailyBudget = 300,
      monthlyBudget = 8000,
      upiStarting = 0,
      cashStarting = 0,
      firstShop = '',
      pin = '',
    }) => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const shops = firstShop?.trim()
        ? [{ id: generateId('shop'), name: firstShop.trim().slice(0, 36), note: 'Pay at month end' }]
        : [];
      const member = normalizeMember({
        id: generateId('mem'),
        name: trimmed,
        color: color || AVATAR_COLORS[members.length % AVATAR_COLORS.length],
        dailyBudget: Number(dailyBudget) || 300,
        monthlyBudget: Number(monthlyBudget) || 8000,
        wallets: {
          upiStarting: Number(upiStarting) || 0,
          cashStarting: Number(cashStarting) || 0,
        },
        shops,
        shortcuts: [],
        goals: [],
        settlements: [],
        pin: pin ? String(pin).slice(0, 4) : '',
        createdAt: Date.now(),
      });
      if (syncMode === 'cloud' && dbRef.current) {
        await cloudSaveMember(dbRef.current, roomCode, member);
      } else {
        setMembers((prev) => [...prev, member]);
      }
      setActiveMemberId(member.id);
      return member;
    },
    [members.length, syncMode, roomCode, setActiveMemberId]
  );

  const deleteMember = useCallback(
    async (memberId) => {
      const memberExpenseIds = expenses.filter((e) => e.memberId === memberId).map((e) => e.id);
      if (syncMode === 'cloud' && dbRef.current) {
        await cloudDeleteMember(dbRef.current, roomCode, memberId, memberExpenseIds);
      } else {
        setMembers((prev) => prev.filter((m) => m.id !== memberId));
        setExpenses((prev) => prev.filter((e) => e.memberId !== memberId));
      }
      return true;
    },
    [expenses, syncMode, roomCode]
  );

  // --- Cloud & Backup ---

  const configureCloudSync = useCallback(
    async (configObj, nextRoomCode, uploadLocalData = false) => {
      const cleanRoom = sanitizeRoomCode(nextRoomCode || roomCode);
      saveFirebaseConfig(configObj);
      saveRoomCode(cleanRoom);
      setSyncMode('connecting');
      setSyncError('');
      if (uploadLocalData && (members.length > 0 || expenses.length > 0)) {
        const db = await connectFirebase(configObj);
        if (db) {
          await cloudUploadBatch(db, cleanRoom, members, expenses);
        }
      }
      setRoomCodeState(cleanRoom);
      setFirebaseConfig(configObj);
    },
    [roomCode, members, expenses]
  );

  const changeRoomCode = useCallback((nextRoomCode) => {
    const clean = sanitizeRoomCode(nextRoomCode);
    saveRoomCode(clean);
    setRoomCodeState(clean);
  }, []);

  const disconnectCloudSync = useCallback(() => {
    clearFirebaseConfig();
    setFirebaseConfig(null);
    setSyncMode('local');
    setSyncError('');
    const local = readLocalStore();
    setMembers(local.members);
    setExpenses(local.expenses);
  }, []);

  const importBackupJSON = useCallback(
    async (parsed) => {
      if (!Array.isArray(parsed?.members) || !Array.isArray(parsed?.expenses)) {
        throw new Error('Invalid backup file format.');
      }
      const normMembers = parsed.members.map(normalizeMember);
      if (syncMode === 'cloud' && dbRef.current) {
        await cloudUploadBatch(dbRef.current, roomCode, normMembers, parsed.expenses);
      } else {
        setMembers(normMembers);
        setExpenses(parsed.expenses);
      }
    },
    [syncMode, roomCode]
  );

  const clearLocalData = useCallback(() => {
    if (syncMode !== 'local') return;
    setMembers([]);
    setExpenses([]);
    setActiveMemberId('');
    try {
      localStorage.removeItem(LOCAL_DATA_KEY);
      localStorage.removeItem(ACTIVE_MEMBER_KEY);
    } catch {
      // ignore
    }
  }, [syncMode, setActiveMemberId]);

  const activeExpenses = expenses.filter((e) => e.memberId === effectiveActiveId);

  return {
    members,
    expenses,
    activeMember,
    activeMemberId: effectiveActiveId,
    activeExpenses,
    setActiveMemberId,
    logoutMember,
    addExpense,
    addExpensesBatch,
    updateExpense,
    deleteExpense,
    restoreExpense,
    addMember,
    updateMember,
    deleteMember,
    addShop,
    deleteShop,
    settleShopTab,
    updateWallets,
    addGoal,
    contributeGoal,
    deleteGoal,
    syncMode,
    syncError,
    roomCode,
    firebaseConfig,
    isEnvConfigured: Boolean(getEnvFirebaseConfig()),
    configureCloudSync,
    changeRoomCode,
    disconnectCloudSync,
    importBackupJSON,
    clearLocalData,
  };
}

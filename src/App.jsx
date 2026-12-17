import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Cloud,
  Palette,
  Users,
  Lock,
  SlidersHorizontal,
  Calculator,
  Store,
  Wallet,
  Trophy,
  Share2,
} from 'lucide-react';
import { useCrewStore } from './hooks/useCrewStore';
import { SmartQuickBar } from './components/SmartQuickBar';
import { ExpenseForm } from './components/ExpenseForm';
import { SpendingOverview } from './components/SpendingOverview';
import { ExpenseFeed } from './components/ExpenseFeed';
import { ShopTabsView } from './components/ShopTabsView';
import { WalletsGoalsView } from './components/WalletsGoalsView';
import { CrewBoardView } from './components/CrewBoardView';
import { RecapCardView } from './components/RecapCardView';
import { CrewModal } from './components/CrewModal';
import { CloudSyncModal } from './components/CloudSyncModal';
import { PinPromptModal } from './components/PinPromptModal';
import { WelcomeSetup } from './components/WelcomeSetup';
import { LookSheet } from './components/LookSheet';
import { formatINR } from './utils/calc';

const LOOK_KEY = 'spendcrew_look_v1';
const DEFAULT_LOOK = { theme: 'ocean', accent: 'cyan', glass: 72, dimming: 0 };

const NAV_TABS = [
  { id: 'track', label: 'Track', icon: Calculator },
  { id: 'tabs', label: 'Tabs', icon: Store },
  { id: 'wallets', label: 'Wallets', icon: Wallet },
  { id: 'crew', label: 'Crew', icon: Trophy },
  { id: 'recap', label: 'Recap', icon: Share2 },
];

export default function App() {
  const store = useCrewStore();

  const [look, setLook] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null');
      if (saved && saved.theme) return { ...DEFAULT_LOOK, ...saved };
    } catch {
      // ignore
    }
    return DEFAULT_LOOK;
  });

  const [activeTab, setActiveTab] = useState('track');
  const [editingExpense, setEditingExpense] = useState(null);
  const [prefillPlace, setPrefillPlace] = useState('');
  const [crewModal, setCrewModal] = useState({ open: false, tab: 'crew' });
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  const [pinTarget, setPinTarget] = useState(null);
  const [unlockedIds, setUnlockedIds] = useState(() => new Set());
  const [toast, setToast] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', look.theme);
    root.setAttribute('data-accent', look.accent);
    root.style.setProperty('--glass-alpha', String((look.glass ?? 72) / 100));
    root.style.setProperty('--dim-alpha', String((look.dimming ?? 0) / 100));
    try {
      localStorage.setItem(LOOK_KEY, JSON.stringify(look));
    } catch {
      // ignore
    }
  }, [look]);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const showToast = useCallback((message, undoItem = null) => {
    setToast({ message, undoItem, ts: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const pendingTabDue = useMemo(() => {
    const gross = store.activeExpenses
      .filter((e) => e.paymentMode === 'Tab' && !e.tabSettled)
      .reduce((s, e) => s + Number(e.amount || 0), 0);
    const partial = (store.activeMember?.settlements || [])
      .filter((st) => !st.settledExpenseIds || st.settledExpenseIds.length === 0)
      .reduce((s, st) => s + Number(st.amount || 0), 0);
    return Math.max(0, Math.round((gross - partial) * 100) / 100);
  }, [store.activeExpenses, store.activeMember]);

  const knownPlaces = useMemo(() => {
    const set = new Set();
    (store.activeMember?.shops || []).forEach((s) => set.add(s.name));
    store.expenses.forEach((e) => {
      if (e.place) set.add(e.place);
      if (e.shopName) set.add(e.shopName);
    });
    return Array.from(set).sort();
  }, [store.activeMember, store.expenses]);

  const handleSelectMember = useCallback(
    (member) => {
      if (!member || member.id === store.activeMemberId) return;
      if (member.pin && !unlockedIds.has(member.id)) {
        setPinTarget(member);
        return;
      }
      setEditingExpense(null);
      setPrefillPlace('');
      store.setActiveMemberId(member.id);
    },
    [store, unlockedIds]
  );

  const handlePinUnlocked = (memberId) => {
    setUnlockedIds((prev) => {
      const next = new Set(prev);
      next.add(memberId);
      return next;
    });
    setPinTarget(null);
    setEditingExpense(null);
    store.setActiveMemberId(memberId);
  };

  const handleSaveExpense = async (payload) => {
    if (editingExpense) {
      await store.updateExpense(editingExpense.id, payload);
      setEditingExpense(null);
      showToast(`Updated ${formatINR(payload.amount)}`);
    } else {
      await store.addExpense(payload);
      setPrefillPlace('');
      showToast(
        payload.paymentMode === 'Tab'
          ? `Added ${formatINR(payload.amount)} to ${payload.shopName || 'Shop'} Tab`
          : `Logged ${formatINR(payload.amount)} for ${store.activeMember?.name}`
      );
    }
  };

  const handleBatchLog = async (items) => {
    if (!items.length) return;
    await store.addExpensesBatch(items);
    const total = items.reduce((s, i) => s + Number(i.amount || 0), 0);
    showToast(`Logged ${items.length} ${items.length === 1 ? 'item' : 'items'} (${formatINR(total)})`);
  };

  const handleDeleteExpense = async (expenseId) => {
    if (editingExpense?.id === expenseId) setEditingExpense(null);
    const removed = await store.deleteExpense(expenseId);
    if (removed) {
      showToast(`Deleted ${formatINR(removed.amount)}`, removed);
    }
  };

  const handleUndoDelete = async () => {
    if (!toast?.undoItem) return;
    await store.restoreExpense(toast.undoItem);
    setToast(null);
  };

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    try {
      await installPrompt.userChoice;
    } catch {
      // ignore
    }
    setInstallPrompt(null);
  };

  const syncLabel =
    store.syncMode === 'cloud'
      ? `Live · ${store.roomCode}`
      : store.syncMode === 'connecting'
      ? 'Connecting...'
      : store.syncMode === 'error'
      ? 'Sync Error'
      : 'Local Only';

  const formKey = editingExpense
    ? `edit_${editingExpense.id}`
    : prefillPlace
    ? `place_${prefillPlace}`
    : `new_${store.activeMemberId}`;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              ₹
            </div>
            <div>
              <div className="brand-title serif-title" style={{ fontSize: 20 }}>
                SpendCrew
              </div>
              <span className="brand-sub">Personal daily trackers for your crew</span>
            </div>
          </div>

          <div className="topbar-actions">
            {store.members.length > 0 && (
              <button
                type="button"
                className="avatar-stack"
                onClick={() => setCrewModal({ open: true, tab: 'crew' })}
                title="Manage Crew"
              >
                <span className="avatar-stack-dots">
                  {store.members.slice(0, 4).map((m) => (
                    <span key={m.id} className="avatar-dot" style={{ backgroundColor: m.color }}>
                      {m.name.slice(0, 1)}
                    </span>
                  ))}
                </span>
                <span className="mono" style={{ fontSize: 11.5, fontWeight: 700 }}>
                  {store.members.length}
                </span>
              </button>
            )}

            <button
              id="look-theme-btn"
              type="button"
              className="sync-btn"
              onClick={() => setLookOpen(true)}
              title="Customize theme, accent & glass look"
            >
              <Palette size={14} />
              <span>Look</span>
            </button>

            <button
              id="cloud-sync-btn"
              type="button"
              className="sync-btn"
              onClick={() => setSyncModalOpen(true)}
              title="Configure live Firebase sync & invite friends"
            >
              <span className={`sync-dot ${store.syncMode}`} />
              <Cloud size={14} />
              <span>{syncLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {store.members.length > 0 && (
        <nav className="crew-strip-wrap" aria-label="Switch friend profile">
          <div className="crew-strip">
            <span className="crew-label">Crew ({store.members.length})</span>
            {store.members.map((m) => {
              const isActive = m.id === store.activeMemberId;
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`member-pill ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelectMember(m)}
                  aria-current={isActive ? 'true' : undefined}
                >
                  <span className="avatar-dot" style={{ backgroundColor: m.color }}>
                    {m.name.slice(0, 1)}
                  </span>
                  <span>{m.name}</span>
                  {m.pin && !unlockedIds.has(m.id) && !isActive && <Lock size={11} />}
                </button>
              );
            })}

            <button
              id="manage-crew-btn"
              type="button"
              className="manage-crew-btn"
              onClick={() => setCrewModal({ open: true, tab: 'crew' })}
            >
              <Users size={13} />
              Manage Crew
            </button>
          </div>
        </nav>
      )}

      <main className="main-container">
        {!store.activeMember ? (
          <WelcomeSetup
            syncMode={store.syncMode}
            onCreateFirstMember={async (data) => {
              const created = await store.addMember(data);
              if (created) showToast(`Welcome, ${created.name}!`);
            }}
            onOpenCloudSync={() => setSyncModalOpen(true)}
          />
        ) : (
          <>
            <div className="profile-banner">
              <div className="profile-heading">
                <span
                  className="avatar-dot avatar-lg"
                  style={{ backgroundColor: store.activeMember.color }}
                >
                  {store.activeMember.name.slice(0, 1)}
                </span>
                <div>
                  <h1 className="serif-title" style={{ fontSize: 28 }}>
                    {store.activeMember.name}&apos;s Daily Tracker
                  </h1>
                  <p>
                    Private ledger · Daily limit{' '}
                    <span className="mono">{formatINR(store.activeMember.dailyBudget || 300)}</span>
                    {pendingTabDue > 0 ? ` · Month-end tabs ${formatINR(pendingTabDue)}` : ''}
                    {store.activeMember.pin ? ' · PIN locked' : ''}
                  </p>
                </div>
              </div>

              <div className="banner-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCrewModal({ open: true, tab: 'edit' })}
                >
                  <SlidersHorizontal size={14} />
                  Profile &amp; Budget
                </button>
              </div>
            </div>

            {activeTab === 'track' && (
              <>
                <SmartQuickBar activeMember={store.activeMember} onBatchLog={handleBatchLog} />

                <div className="workspace-grid">
                  <div className="column-stack">
                    <ExpenseForm
                      key={formKey}
                      activeMember={store.activeMember}
                      editingExpense={editingExpense}
                      initialPlace={prefillPlace}
                      knownPlaces={knownPlaces}
                      onSaveExpense={handleSaveExpense}
                      onCancelEdit={() => {
                        setEditingExpense(null);
                        setPrefillPlace('');
                      }}
                      onUpdateShortcuts={async (nextShortcuts) => {
                        await store.updateMember(store.activeMember.id, { shortcuts: nextShortcuts });
                      }}
                      onAddShop={async (shopData) => {
                        const created = await store.addShop(shopData);
                        if (created) showToast(`Added shop: ${created.name}`);
                        return created;
                      }}
                    />
                  </div>

                  <div className="column-stack">
                    <SpendingOverview
                      activeMember={store.activeMember}
                      expenses={store.activeExpenses}
                      onOpenProfileSettings={() => setCrewModal({ open: true, tab: 'edit' })}
                    />

                    <ExpenseFeed
                      activeMember={store.activeMember}
                      expenses={store.activeExpenses}
                      onEditExpense={(item) => {
                        setEditingExpense(item);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      onDeleteExpense={handleDeleteExpense}
                    />
                  </div>
                </div>
              </>
            )}

            {activeTab === 'tabs' && (
              <ShopTabsView
                activeMember={store.activeMember}
                expenses={store.activeExpenses}
                onAddShop={async (shopData) => {
                  const created = await store.addShop(shopData);
                  if (created) showToast(`Added shop: ${created.name}`);
                  return created;
                }}
                onDeleteShop={async (id) => {
                  await store.deleteShop(id);
                  showToast('Shop removed');
                }}
                onAddTabExpense={async (payload) => {
                  await store.addExpense(payload);
                  showToast(`Added ${formatINR(payload.amount)} to ${payload.shopName} tab`);
                }}
                onSettleShopTab={async (payload) => {
                  await store.settleShopTab(payload);
                  showToast(
                    `Settled ${formatINR(payload.amount)} for ${payload.shopName} via ${payload.paymentMode}`
                  );
                }}
              />
            )}

            {activeTab === 'wallets' && (
              <WalletsGoalsView
                activeMember={store.activeMember}
                expenses={store.activeExpenses}
                onUpdateWallets={async (patch) => {
                  await store.updateWallets(patch);
                  showToast('Wallet balance updated');
                }}
                onAddGoal={async (goalData) => {
                  const created = await store.addGoal(goalData);
                  if (created) showToast(`Created goal jar: ${created.title}`);
                }}
                onContributeGoal={async (goalId, delta) => {
                  await store.contributeGoal(goalId, delta);
                  showToast(`Added ${formatINR(delta)} to savings jar`);
                }}
                onDeleteGoal={async (goalId) => {
                  await store.deleteGoal(goalId);
                  showToast('Goal jar removed');
                }}
              />
            )}

            {activeTab === 'crew' && (
              <CrewBoardView
                members={store.members}
                expenses={store.expenses}
                activeMember={store.activeMember}
                onToggleHideAmount={async (hide) => {
                  await store.updateMember(store.activeMember.id, { hideAmountOnBoard: hide });
                  showToast(hide ? 'Your ₹ totals are now hidden on the board' : 'Showing your ₹ totals on the board');
                }}
                onQuickLogPlace={(spotName) => {
                  setEditingExpense(null);
                  setPrefillPlace(spotName);
                  setActiveTab('track');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeTab === 'recap' && (
              <RecapCardView
                activeMember={store.activeMember}
                expenses={store.activeExpenses}
                installPrompt={installPrompt}
                onInstallApp={handleInstallApp}
              />
            )}
          </>
        )}
      </main>

      {/* Floating Pill Bottom Dock (Screenshot 102248) */}
      {store.activeMember && (
        <div className="bottom-dock-wrap">
          <nav className="bottom-dock" aria-label="Main navigation">
            {NAV_TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  id={`nav-tab-${t.id}`}
                  type="button"
                  className={`dock-item ${isActive ? 'active' : ''}`}
                  onClick={() => setActiveTab(t.id)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon size={17} strokeWidth={2.2} />
                  <span>{t.label}</span>
                  {t.id === 'tabs' && pendingTabDue > 0 && (
                    <span className="dock-badge">₹</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      <LookSheet
        isOpen={lookOpen}
        look={look}
        onChangeLook={(patch) => setLook((prev) => ({ ...prev, ...patch }))}
        onResetLook={() => setLook(DEFAULT_LOOK)}
        onClose={() => setLookOpen(false)}
      />

      <CrewModal
        isOpen={crewModal.open}
        initialTab={crewModal.tab}
        members={store.members}
        expenses={store.expenses}
        activeMember={store.activeMember}
        onClose={() => setCrewModal({ open: false, tab: 'crew' })}
        onSelectMember={handleSelectMember}
        onAddMember={async (data) => {
          const added = await store.addMember(data);
          if (added) showToast(`Added ${added.name} to your crew`);
        }}
        onUpdateMember={async (id, patch) => {
          await store.updateMember(id, patch);
          showToast('Profile settings saved');
        }}
        onDeleteMember={async (id) => {
          const ok = await store.deleteMember(id);
          if (ok) showToast('Member removed');
          return ok;
        }}
      />

      <CloudSyncModal
        isOpen={syncModalOpen}
        syncMode={store.syncMode}
        syncError={store.syncError}
        roomCode={store.roomCode}
        firebaseConfig={store.firebaseConfig}
        isEnvConfigured={store.isEnvConfigured}
        members={store.members}
        expenses={store.expenses}
        onClose={() => setSyncModalOpen(false)}
        onConfigureCloud={async (cfg, room, uploadLocal) => {
          await store.configureCloudSync(cfg, room, uploadLocal);
          showToast(`Connected to live room: ${room}`);
        }}
        onChangeRoomCode={(next) => {
          store.changeRoomCode(next);
          showToast(`Switched to room: ${next}`);
        }}
        onDisconnectCloud={() => {
          store.disconnectCloudSync();
          showToast('Disconnected cloud sync');
        }}
        onImportJSON={async (parsed) => {
          await store.importBackupJSON(parsed);
          showToast('Backup imported successfully');
        }}
        onClearLocal={() => {
          store.clearLocalData();
          showToast('Local data cleared');
        }}
      />

      <PinPromptModal
        targetMember={pinTarget}
        onSuccess={handlePinUnlocked}
        onCancel={() => setPinTarget(null)}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.undoItem && (
            <button type="button" className="toast-action" onClick={handleUndoDelete}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

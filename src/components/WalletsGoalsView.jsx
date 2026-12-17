import { useState, useMemo } from 'react';
import {
  Wallet,
  Banknote,
  Smartphone,
  PiggyBank,
  Plus,
  Trash2,
  Sparkles,
  Check,
  Store,
} from 'lucide-react';
import { AVATAR_COLORS } from '../data/defaults';
import { formatINR, toLocalDateKey, evaluateAmountExpression } from '../utils/calc';

export function WalletsGoalsView({
  activeMember,
  expenses,
  onUpdateWallets,
  onAddGoal,
  onContributeGoal,
  onDeleteGoal,
}) {
  const wallets = activeMember?.wallets || { upiStarting: 5000, cashStarting: 1200 };
  const goals = activeMember?.goals || [];
  const settlements = activeMember?.settlements || [];

  const [editingWallets, setEditingWallets] = useState(false);
  const [upiStartInput, setUpiStartInput] = useState(String(wallets.upiStarting));
  const [cashStartInput, setCashStartInput] = useState(String(wallets.cashStarting));

  // New goal form
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [customAddByGoal, setCustomAddByGoal] = useState({});

  const todayKey = toLocalDateKey(new Date());

  const balances = useMemo(() => {
    let upiSpent = 0;
    let cashSpent = 0;
    let cardSpent = 0;
    let pendingTabs = 0;
    let todayTotal = 0;

    expenses.forEach((e) => {
      const amt = Number(e.amount || 0);
      if (e.date === todayKey) todayTotal += amt;
      if (e.paymentMode === 'Cash') cashSpent += amt;
      else if (e.paymentMode === 'Card') cardSpent += amt;
      else if (e.paymentMode === 'Tab') {
        if (!e.tabSettled) pendingTabs += amt;
      } else {
        upiSpent += amt;
      }
    });

    // Deduct settled shop tab payments from UPI or Cash
    let upiSettled = 0;
    let cashSettled = 0;
    let partialSettled = 0;
    settlements.forEach((st) => {
      const amt = Number(st.amount || 0);
      if (st.paymentMode === 'Cash') cashSettled += amt;
      else upiSettled += amt;
      if (!st.settledExpenseIds || st.settledExpenseIds.length === 0) {
        partialSettled += amt;
      }
    });

    const netPendingTabs = Math.max(0, pendingTabs - partialSettled);
    const upiLeft = Number(wallets.upiStarting || 0) - upiSpent - upiSettled;
    const cashLeft = Number(wallets.cashStarting || 0) - cashSpent - cashSettled;
    const totalLeft = upiLeft + cashLeft;
    const safeAfterTabs = totalLeft - netPendingTabs;

    return {
      upiSpent: upiSpent + upiSettled,
      cashSpent: cashSpent + cashSettled,
      cardSpent,
      upiLeft,
      cashLeft,
      totalLeft,
      netPendingTabs,
      safeAfterTabs,
      todayTotal,
    };
  }, [expenses, settlements, wallets, todayKey]);

  const dailyBudget = Number(activeMember?.dailyBudget) || 350;
  const unspentToday = Math.max(0, dailyBudget - balances.todayTotal);

  const handleSaveWallets = async (e) => {
    e.preventDefault();
    await onUpdateWallets({
      upiStarting: Number(upiStartInput) || 0,
      cashStarting: Number(cashStartInput) || 0,
    });
    setEditingWallets(false);
  };

  const handleQuickTopUp = async (type, delta) => {
    if (type === 'upi') {
      await onUpdateWallets({ upiStarting: Number(wallets.upiStarting || 0) + delta });
    } else {
      await onUpdateWallets({ cashStarting: Number(wallets.cashStarting || 0) + delta });
    }
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    const target = evaluateAmountExpression(goalTarget);
    if (!goalTitle.trim() || !target) return;
    await onAddGoal({
      title: goalTitle.trim(),
      target,
      saved: evaluateAmountExpression(goalSaved) || 0,
      color: AVATAR_COLORS[goals.length % AVATAR_COLORS.length],
    });
    setGoalTitle('');
    setGoalTarget('');
    setGoalSaved('');
    setShowGoalForm(false);
  };

  const handleCustomContribute = async (goalId) => {
    const val = evaluateAmountExpression(customAddByGoal[goalId] || '');
    if (!val) return;
    await onContributeGoal(goalId, val);
    setCustomAddByGoal((prev) => ({ ...prev, [goalId]: '' }));
  };

  return (
    <div className="column-stack">
      {/* Pocket / Wallet Balance Section */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Wallet size={17} /> Pocket &amp; Wallet Balances ({activeMember?.name})
            </h2>
            <span className="card-subtitle">
              Live remaining money after your UPI/Cash expenses and settled shop tabs
            </span>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setUpiStartInput(String(wallets.upiStarting));
              setCashStartInput(String(wallets.cashStarting));
              setEditingWallets((v) => !v);
            }}
          >
            {editingWallets ? 'Close' : 'Set Starting Allowance'}
          </button>
        </div>

        {editingWallets && (
          <form onSubmit={handleSaveWallets} className="settle-box" style={{ marginBottom: 16 }}>
            <div className="inline-two" style={{ marginBottom: 10 }}>
              <div>
                <label className="field-label" htmlFor="upi-start-input">
                  UPI / Bank Starting Balance (₹)
                </label>
                <input
                  id="upi-start-input"
                  type="number"
                  className="text-input mono"
                  value={upiStartInput}
                  onChange={(e) => setUpiStartInput(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="cash-start-input">
                  Cash in Hand Starting Balance (₹)
                </label>
                <input
                  id="cash-start-input"
                  type="number"
                  className="text-input mono"
                  value={cashStartInput}
                  onChange={(e) => setCashStartInput(e.target.value)}
                />
              </div>
            </div>
            <button type="submit" className="btn-primary">
              <Check size={15} /> Save Wallet Allowances
            </button>
          </form>
        )}

        <div className="wallet-grid">
          <div className="wallet-tile">
            <div className="wallet-tile-top">
              <span className="wallet-icon upi">
                <Smartphone size={17} />
              </span>
              <span className="card-subtitle">UPI / Bank Pocket</span>
            </div>
            <div
              className="mono wallet-amount"
              style={{ color: balances.upiLeft < 0 ? 'var(--danger)' : 'var(--text-primary)' }}
            >
              {formatINR(balances.upiLeft)}
            </div>
            <div className="card-subtitle">
              Allowance <span className="mono">{formatINR(wallets.upiStarting)}</span> · Spent{' '}
              <span className="mono">{formatINR(balances.upiSpent)}</span>
            </div>
            <div className="chip-row" style={{ marginTop: 10, marginBottom: 0 }}>
              <button type="button" className="nudge-chip" onClick={() => handleQuickTopUp('upi', 500)}>
                +₹500
              </button>
              <button type="button" className="nudge-chip" onClick={() => handleQuickTopUp('upi', 1000)}>
                +₹1,000
              </button>
            </div>
          </div>

          <div className="wallet-tile">
            <div className="wallet-tile-top">
              <span className="wallet-icon cash">
                <Banknote size={17} />
              </span>
              <span className="card-subtitle">Cash in Hand</span>
            </div>
            <div
              className="mono wallet-amount"
              style={{ color: balances.cashLeft < 0 ? 'var(--danger)' : 'var(--text-primary)' }}
            >
              {formatINR(balances.cashLeft)}
            </div>
            <div className="card-subtitle">
              Allowance <span className="mono">{formatINR(wallets.cashStarting)}</span> · Spent{' '}
              <span className="mono">{formatINR(balances.cashSpent)}</span>
            </div>
            <div className="chip-row" style={{ marginTop: 10, marginBottom: 0 }}>
              <button type="button" className="nudge-chip" onClick={() => handleQuickTopUp('cash', 200)}>
                +₹200
              </button>
              <button type="button" className="nudge-chip" onClick={() => handleQuickTopUp('cash', 500)}>
                +₹500
              </button>
            </div>
          </div>

          <div className="wallet-tile highlight">
            <div className="wallet-tile-top">
              <span className="wallet-icon tab">
                <Store size={17} />
              </span>
              <span className="card-subtitle">Safe Balance (After Tabs)</span>
            </div>
            <div
              className="mono wallet-amount"
              style={{ color: balances.safeAfterTabs < 0 ? 'var(--danger)' : 'var(--accent)' }}
            >
              {formatINR(balances.safeAfterTabs)}
            </div>
            <div className="card-subtitle">
              Combined <span className="mono">{formatINR(balances.totalLeft)}</span> − Month-End Tabs{' '}
              <span className="mono">{formatINR(balances.netPendingTabs)}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Savings Goal Jars Section */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <PiggyBank size={17} /> Savings Goal Jars
            </h2>
            <span className="card-subtitle">
              Save toward trips, gadgets, or wishlists — sweep unspent daily budget straight in
            </span>
          </div>
          <button
            id="new-goal-btn"
            type="button"
            className="btn-primary"
            style={{ width: 'auto' }}
            onClick={() => setShowGoalForm((v) => !v)}
          >
            <Plus size={15} /> {showGoalForm ? 'Cancel' : 'New Goal'}
          </button>
        </div>

        {unspentToday > 0 && goals.length > 0 && (
          <div className="sweep-banner">
            <div>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={14} /> You have {formatINR(unspentToday)} unspent in today&apos;s budget!
              </strong>
              <span className="card-subtitle" style={{ display: 'block', marginTop: 2 }}>
                Tap &ldquo;Sweep {formatINR(unspentToday)}&rdquo; on any jar below to lock in today&apos;s savings.
              </span>
            </div>
          </div>
        )}

        {showGoalForm && (
          <form onSubmit={handleCreateGoal} className="settle-box" style={{ marginBottom: 16 }}>
            <div className="inline-two" style={{ marginBottom: 10 }}>
              <div>
                <label className="field-label" htmlFor="goal-title-input">
                  Goal Name
                </label>
                <input
                  id="goal-title-input"
                  type="text"
                  className="text-input"
                  placeholder="e.g., Goa Trip, Sneakers, Phone"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="goal-target-input">
                  Target Amount (₹)
                </label>
                <input
                  id="goal-target-input"
                  type="text"
                  inputMode="decimal"
                  className="text-input mono"
                  placeholder="5000"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="form-field">
              <label className="field-label" htmlFor="goal-saved-input">
                Already Saved (₹, optional)
              </label>
              <input
                id="goal-saved-input"
                type="text"
                inputMode="decimal"
                className="text-input mono"
                placeholder="0"
                value={goalSaved}
                onChange={(e) => setGoalSaved(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary">
              <Plus size={15} /> Create Goal Jar
            </button>
          </form>
        )}

        {goals.length === 0 ? (
          <div className="empty-state">
            <PiggyBank size={28} strokeWidth={1.6} />
            <p>No savings goals yet. Click &ldquo;New Goal&rdquo; to start a jar for a trip or gadget.</p>
          </div>
        ) : (
          <div className="two-col-cards">
            {goals.map((goal) => {
              const pct = Math.min(100, Math.round((Number(goal.saved || 0) / Math.max(goal.target, 1)) * 100));
              const remaining = Math.max(0, goal.target - Number(goal.saved || 0));
              const reached = remaining <= 0;

              return (
                <div key={goal.id} className="goal-card">
                  <div className="shop-card-top" style={{ marginBottom: 10 }}>
                    <div className="goal-ring-head">
                      <svg viewBox="0 0 44 44" className="goal-ring-svg" aria-hidden="true">
                        <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="4" />
                        <circle
                          cx="22"
                          cy="22"
                          r="18"
                          fill="none"
                          stroke={goal.color || 'var(--accent)'}
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={`${(pct / 100) * 113.1} 113.1`}
                          transform="rotate(-90 22 22)"
                        />
                        <text x="22" y="25" textAnchor="middle" fill="var(--text-primary)" fontSize="10" fontWeight="800" className="mono">
                          {pct}%
                        </text>
                      </svg>
                      <div>
                        <h3 className="card-title serif-title" style={{ fontSize: 18 }}>{goal.title}</h3>
                        <span className="card-subtitle">
                          {reached ? 'Goal reached!' : `${formatINR(remaining)} to go`}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="row-icon-btn delete"
                      onClick={() => onDeleteGoal(goal.id)}
                      title="Delete goal"
                      aria-label={`Delete ${goal.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="cat-row-top" style={{ marginBottom: 6 }}>
                    <span className="mono" style={{ fontWeight: 700, fontSize: 16 }}>
                      {formatINR(goal.saved)}
                    </span>
                    <span className="mono card-subtitle">
                      / {formatINR(goal.target)} ({pct}%)
                    </span>
                  </div>

                  <div className="progress-track" style={{ marginBottom: 12 }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${pct}%`, backgroundColor: goal.color || 'var(--accent)' }}
                    />
                  </div>

                  <div className="chip-row" style={{ marginBottom: 8 }}>
                    {unspentToday > 0 && !reached && (
                      <button
                        type="button"
                        className="nudge-chip"
                        style={{ background: 'var(--accent-soft)', color: 'var(--accent)', borderColor: 'var(--accent)' }}
                        onClick={() => onContributeGoal(goal.id, unspentToday)}
                      >
                        Sweep {formatINR(unspentToday)}
                      </button>
                    )}
                    <button type="button" className="nudge-chip" onClick={() => onContributeGoal(goal.id, 50)}>
                      +₹50
                    </button>
                    <button type="button" className="nudge-chip" onClick={() => onContributeGoal(goal.id, 100)}>
                      +₹100
                    </button>
                    <button type="button" className="nudge-chip" onClick={() => onContributeGoal(goal.id, 500)}>
                      +₹500
                    </button>
                  </div>

                  <div className="invite-box" style={{ marginTop: 4 }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="text-input mono"
                      placeholder="Custom ₹"
                      value={customAddByGoal[goal.id] || ''}
                      onChange={(e) =>
                        setCustomAddByGoal((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleCustomContribute(goal.id)}
                      disabled={!evaluateAmountExpression(customAddByGoal[goal.id] || '')}
                    >
                      Add
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

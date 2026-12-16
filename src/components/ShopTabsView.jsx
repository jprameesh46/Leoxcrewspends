import { useState, useMemo } from 'react';
import {
  Store,
  Plus,
  CheckCircle2,
  Trash2,
  Clock,
  Receipt,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  formatINR,
  formatFriendlyDate,
  toLocalDateKey,
  toLocalTimeString,
  evaluateAmountExpression,
} from '../utils/calc';
import { guessCategory } from '../utils/smartParser';

export function ShopTabsView({
  activeMember,
  expenses,
  onAddShop,
  onDeleteShop,
  onAddTabExpense,
  onSettleShopTab,
}) {
  const shops = activeMember?.shops || [];
  const settlements = activeMember?.settlements || [];

  const [newShopName, setNewShopName] = useState('');
  const [newShopNote, setNewShopNote] = useState('');
  const [expandedShopId, setExpandedShopId] = useState(() => shops[0]?.id || '');

  // Inline quick-add per shop
  const [quickItemByShop, setQuickItemByShop] = useState({});
  const [quickAmtByShop, setQuickAmtByShop] = useState({});

  // Settle drawer state per shop
  const [settlingShopId, setSettlingShopId] = useState('');
  const [settleMode, setSettleMode] = useState('UPI');
  const [settleAmountInput, setSettleAmountInput] = useState('');

  const shopSummaries = useMemo(() => {
    const tabExpenses = expenses.filter((e) => e.paymentMode === 'Tab');
    const shopMap = new Map();

    shops.forEach((s) => {
      shopMap.set(s.id, {
        ...s,
        unpaidItems: [],
        settledItems: [],
        unpaidGross: 0,
        partialPaid: 0,
        netDue: 0,
      });
    });

    // Also group any ad-hoc Tab entries whose shopId isn't in saved shops
    tabExpenses.forEach((e) => {
      const key = e.shopId && shopMap.has(e.shopId) ? e.shopId : `adhoc_${e.shopName || 'Local Shop'}`;
      if (!shopMap.has(key)) {
        shopMap.set(key, {
          id: key,
          name: e.shopName || 'Local Shop',
          note: 'Pay at month end',
          adhoc: true,
          unpaidItems: [],
          settledItems: [],
          unpaidGross: 0,
          partialPaid: 0,
          netDue: 0,
        });
      }
      const entry = shopMap.get(key);
      if (e.tabSettled) {
        entry.settledItems.push(e);
      } else {
        entry.unpaidItems.push(e);
        entry.unpaidGross += Number(e.amount || 0);
      }
    });

    // Subtract any partial settlements (settlements that did not mark specific expenseIds settled)
    settlements.forEach((st) => {
      const target = shopMap.get(st.shopId);
      if (target && (!st.settledExpenseIds || st.settledExpenseIds.length === 0)) {
        target.partialPaid += Number(st.amount || 0);
      }
    });

    return Array.from(shopMap.values()).map((s) => ({
      ...s,
      unpaidItems: s.unpaidItems.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      netDue: Math.max(0, Math.round((s.unpaidGross - s.partialPaid) * 100) / 100),
    }));
  }, [shops, expenses, settlements]);

  const totalPendingDue = shopSummaries.reduce((sum, s) => sum + s.netDue, 0);
  const totalUnpaidCount = shopSummaries.reduce((sum, s) => sum + s.unpaidItems.length, 0);

  const handleCreateShop = async (e) => {
    e.preventDefault();
    if (!newShopName.trim()) return;
    const created = await onAddShop({ name: newShopName, note: newShopNote });
    setNewShopName('');
    setNewShopNote('');
    if (created) setExpandedShopId(created.id);
  };

  const handleQuickAddItem = async (shop) => {
    const rawAmt = quickAmtByShop[shop.id] || '';
    const amt = evaluateAmountExpression(rawAmt);
    if (!amt) return;
    const note = (quickItemByShop[shop.id] || '').trim() || `${shop.name} item`;

    await onAddTabExpense({
      amount: amt,
      category: guessCategory(`${note} ${shop.name}`),
      note,
      place: shop.name,
      paymentMode: 'Tab',
      shopId: shop.adhoc ? '' : shop.id,
      shopName: shop.name,
      date: toLocalDateKey(new Date()),
      time: toLocalTimeString(new Date()),
    });

    setQuickItemByShop((prev) => ({ ...prev, [shop.id]: '' }));
    setQuickAmtByShop((prev) => ({ ...prev, [shop.id]: '' }));
  };

  const openSettlePanel = (shop) => {
    setSettlingShopId(shop.id);
    setSettleMode('UPI');
    setSettleAmountInput(String(shop.netDue));
  };

  const handleConfirmSettle = async (shop) => {
    const amt = evaluateAmountExpression(settleAmountInput);
    if (!amt) return;
    const isFull = amt >= shop.netDue - 0.01;
    await onSettleShopTab({
      shopId: shop.id,
      shopName: shop.name,
      amount: amt,
      paymentMode: settleMode,
      settleAll: isFull,
      expenseIds: shop.unpaidItems.map((i) => i.id),
      note: isFull ? 'Month-end full bill settled' : 'Partial payment towards tab',
    });
    setSettlingShopId('');
    setSettleAmountInput('');
  };

  return (
    <div className="column-stack">
      <section className="card">
        <div className="budget-hero" style={{ marginBottom: 12 }}>
          <div>
            <span className="card-subtitle">Total Pending Month-End Tabs ({activeMember?.name})</span>
            <div className="big-amount" style={{ color: totalPendingDue > 0 ? 'var(--warn)' : 'var(--accent)' }}>
              {formatINR(totalPendingDue)}
            </div>
            <p className="card-subtitle" style={{ margin: '6px 0 0' }}>
              {totalUnpaidCount} unpaid {totalUnpaidCount === 1 ? 'item' : 'items'} across{' '}
              {shopSummaries.filter((s) => s.netDue > 0).length} active shop{' '}
              {shopSummaries.filter((s) => s.netDue > 0).length === 1 ? 'account' : 'accounts'}.
              Items taken on tab don&apos;t cut your wallet until you settle at month-end.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateShop} className="shop-create-row">
          <input
            id="new-shop-name-input"
            type="text"
            className="text-input"
            placeholder="Add shop (e.g., Anna Tea Shop, Hostel Canteen, Bakery)"
            value={newShopName}
            onChange={(e) => setNewShopName(e.target.value)}
            maxLength={36}
          />
          <input
            type="text"
            className="text-input"
            placeholder="Optional note (e.g., Pay on 1st)"
            value={newShopNote}
            onChange={(e) => setNewShopNote(e.target.value)}
            maxLength={50}
          />
          <button
            id="add-shop-btn"
            type="submit"
            className="btn-primary"
            style={{ width: 'auto', whiteSpace: 'nowrap' }}
            disabled={!newShopName.trim()}
          >
            <Plus size={15} /> Add Shop
          </button>
        </form>
      </section>

      <div className="two-col-cards">
        {shopSummaries.map((shop) => {
          const isExpanded = expandedShopId === shop.id;
          const isSettling = settlingShopId === shop.id;

          return (
            <section key={shop.id} className="card shop-card">
              <div className="shop-card-top">
                <div className="expense-left">
                  <span className="cat-icon-badge" style={{ backgroundColor: '#D97706', width: 38, height: 38, borderRadius: 10 }}>
                    <Store size={18} />
                  </span>
                  <div>
                    <h3 className="card-title">{shop.name}</h3>
                    <span className="card-subtitle">{shop.note || 'Monthly credit account'}</span>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div className="mono" style={{ fontSize: 22, fontWeight: 800, color: shop.netDue > 0 ? 'var(--warn)' : 'var(--accent)' }}>
                    {formatINR(shop.netDue)}
                  </div>
                  <span className="card-subtitle">
                    {shop.netDue > 0
                      ? `${shop.unpaidItems.length} unpaid ${shop.unpaidItems.length === 1 ? 'item' : 'items'}`
                      : 'All clear'}
                  </span>
                </div>
              </div>

              {/* Quick add directly onto this shop's tab */}
              <div className="shop-quick-add">
                <input
                  type="text"
                  className="text-input"
                  placeholder={`Took item at ${shop.name}...`}
                  value={quickItemByShop[shop.id] || ''}
                  onChange={(e) =>
                    setQuickItemByShop((prev) => ({ ...prev, [shop.id]: e.target.value }))
                  }
                />
                <input
                  type="text"
                  inputMode="decimal"
                  className="text-input mono"
                  style={{ width: 92 }}
                  placeholder="₹ Amt"
                  value={quickAmtByShop[shop.id] || ''}
                  onChange={(e) =>
                    setQuickAmtByShop((prev) => ({ ...prev, [shop.id]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleQuickAddItem(shop);
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => handleQuickAddItem(shop)}
                  disabled={!evaluateAmountExpression(quickAmtByShop[shop.id] || '')}
                >
                  <Plus size={14} /> Tab
                </button>
              </div>

              <div className="shop-card-actions">
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => setExpandedShopId(isExpanded ? '' : shop.id)}
                >
                  {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  {isExpanded ? 'Hide items' : `View items (${shop.unpaidItems.length})`}
                </button>

                <div className="btn-row">
                  {shop.netDue > 0 && (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ width: 'auto', padding: '7px 12px', fontSize: 12.5 }}
                      onClick={() => (isSettling ? setSettlingShopId('') : openSettlePanel(shop))}
                    >
                      <CheckCircle2 size={14} />
                      {isSettling ? 'Cancel' : 'Settle Month-End Bill'}
                    </button>
                  )}
                  {!shop.adhoc && shop.netDue === 0 && (
                    <button
                      type="button"
                      className="row-icon-btn delete"
                      onClick={() => onDeleteShop(shop.id)}
                      title="Remove shop"
                      aria-label={`Remove ${shop.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {isSettling && (
                <div className="settle-box">
                  <div className="field-label">Pay {shop.name} now (deducts from your wallet)</div>
                  <div className="inline-two" style={{ marginBottom: 10 }}>
                    <div>
                      <span className="card-subtitle">Amount (full or partial)</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        className="text-input mono"
                        value={settleAmountInput}
                        onChange={(e) => setSettleAmountInput(e.target.value)}
                      />
                    </div>
                    <div>
                      <span className="card-subtitle">Paid via</span>
                      <div className="segment-control" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 2 }}>
                        {['UPI', 'Cash'].map((m) => (
                          <button
                            key={m}
                            type="button"
                            className={`segment-btn ${settleMode === m ? 'active' : ''}`}
                            onClick={() => setSettleMode(m)}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => handleConfirmSettle(shop)}
                    disabled={!evaluateAmountExpression(settleAmountInput)}
                  >
                    <CheckCircle2 size={15} />
                    Confirm Payment ({formatINR(evaluateAmountExpression(settleAmountInput) || 0)} via {settleMode})
                  </button>
                </div>
              )}

              {isExpanded && (
                <div className="shop-ledger-list">
                  {shop.unpaidItems.length === 0 ? (
                    <p className="card-subtitle" style={{ margin: '6px 0 0' }}>
                      No pending items on this shop&apos;s tab right now.
                    </p>
                  ) : (
                    shop.unpaidItems.map((item) => (
                      <div key={item.id} className="shop-ledger-row">
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13.5 }}>{item.note}</div>
                          <div className="card-subtitle">
                            {formatFriendlyDate(item.date)} {item.time ? `· ${item.time}` : ''}
                          </div>
                        </div>
                        <span className="mono" style={{ fontWeight: 700 }}>
                          {formatINR(item.amount)}
                        </span>
                      </div>
                    ))
                  )}
                  {shop.partialPaid > 0 && (
                    <div className="shop-ledger-row" style={{ color: 'var(--accent)' }}>
                      <span>Partial payments already paid</span>
                      <span className="mono" style={{ fontWeight: 700 }}>
                        −{formatINR(shop.partialPaid)}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {settlements.length > 0 && (
        <section className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Receipt size={16} /> Month-End Settlement History
            </h2>
            <span className="card-subtitle">
              {settlements.length} {settlements.length === 1 ? 'payment' : 'payments'} recorded
            </span>
          </div>
          <div className="shop-ledger-list" style={{ borderTop: 'none', paddingTop: 0, marginTop: 0 }}>
            {settlements.map((st) => (
              <div key={st.id} className="shop-ledger-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{st.shopName}</div>
                  <div className="card-subtitle" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={11} /> {formatFriendlyDate(st.date)} · {st.note} ·{' '}
                    <span className="mode-badge">{st.paymentMode}</span>
                  </div>
                </div>
                <span className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                  {formatINR(st.amount)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

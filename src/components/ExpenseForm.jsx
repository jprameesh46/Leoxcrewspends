import { useState } from 'react';
import { Plus, Check, X, SlidersHorizontal, Zap, Store } from 'lucide-react';
import { DEFAULT_CATEGORIES, PAYMENT_MODES } from '../data/defaults';
import {
  evaluateAmountExpression,
  formatINR,
  toLocalDateKey,
  toLocalTimeString,
  generateId,
} from '../utils/calc';
import { CategoryIcon } from './CategoryIcon';

const QUICK_NUDGES = [10, 20, 50, 100, 500];

export function ExpenseForm({
  activeMember,
  editingExpense,
  initialPlace = '',
  knownPlaces = [],
  onSaveExpense,
  onCancelEdit,
  onUpdateShortcuts,
  onAddShop,
}) {
  const shops = activeMember?.shops || [];

  const [rawAmount, setRawAmount] = useState(() =>
    editingExpense ? String(editingExpense.amount) : ''
  );
  const [category, setCategory] = useState(() => editingExpense?.category || 'food');
  const [note, setNote] = useState(() => editingExpense?.note || '');
  const [place, setPlace] = useState(() => editingExpense?.place || initialPlace || '');
  const [paymentMode, setPaymentMode] = useState(() => editingExpense?.paymentMode || 'UPI');
  const [selectedShopId, setSelectedShopId] = useState(
    () => editingExpense?.shopId || shops[0]?.id || ''
  );
  const [newShopName, setNewShopName] = useState('');
  const [addingShopInline, setAddingShopInline] = useState(false);
  const [date, setDate] = useState(() => editingExpense?.date || toLocalDateKey(new Date()));

  const [editingShortcuts, setEditingShortcuts] = useState(false);
  const [newScLabel, setNewScLabel] = useState('');
  const [newScAmount, setNewScAmount] = useState('');
  const [newScCat, setNewScCat] = useState('snacks');
  const [newScMode, setNewScMode] = useState('UPI');

  const evaluated = evaluateAmountExpression(rawAmount);
  const isExpression = /[+\-*/()]/.test(rawAmount);
  const shortcuts = activeMember?.shortcuts || [];

  const effectiveShop =
    shops.find((s) => s.id === selectedShopId) || shops[0] || null;

  const handleNudge = (delta) => {
    const current = evaluated || 0;
    setRawAmount(String(current + delta));
  };

  const handleQuickAddShop = async () => {
    if (!newShopName.trim() || !onAddShop) return;
    const created = await onAddShop({ name: newShopName.trim(), note: 'Month-end shop tab' });
    if (created) {
      setSelectedShopId(created.id);
      setNewShopName('');
      setAddingShopInline(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!evaluated) return;

    const isTab = paymentMode === 'Tab';
    const shopObj = isTab ? effectiveShop : null;

    await onSaveExpense({
      amount: evaluated,
      category,
      note: note.trim() || DEFAULT_CATEGORIES.find((c) => c.id === category)?.label || 'Expense',
      place: place.trim() || (shopObj ? shopObj.name : ''),
      paymentMode,
      shopId: shopObj?.id || '',
      shopName: shopObj?.name || (isTab ? 'Local Shop' : ''),
      date,
      time: editingExpense?.time || toLocalTimeString(new Date()),
    });

    if (!editingExpense) {
      setRawAmount('');
      setNote('');
      setPlace('');
      setDate(toLocalDateKey(new Date()));
    }
  };

  const handleQuickTap = async (sc) => {
    if (editingShortcuts) return;
    const isTab = sc.paymentMode === 'Tab';
    const shopObj = isTab ? shops[0] : null;
    await onSaveExpense({
      amount: Number(sc.amount),
      category: sc.category || 'other',
      note: sc.label,
      place: shopObj?.name || '',
      paymentMode: sc.paymentMode || 'UPI',
      shopId: shopObj?.id || '',
      shopName: shopObj?.name || (isTab ? 'Local Shop' : ''),
      date: toLocalDateKey(new Date()),
      time: toLocalTimeString(new Date()),
    });
  };

  const handleAddShortcut = () => {
    const amt = evaluateAmountExpression(newScAmount);
    if (!newScLabel.trim() || !amt) return;
    const next = [
      ...shortcuts,
      {
        id: generateId('sc'),
        label: newScLabel.trim().slice(0, 24),
        amount: amt,
        category: newScCat,
        paymentMode: newScMode,
      },
    ];
    onUpdateShortcuts(next);
    setNewScLabel('');
    setNewScAmount('');
  };

  const handleRemoveShortcut = (id) => {
    onUpdateShortcuts(shortcuts.filter((s) => s.id !== id));
  };

  return (
    <section className="card" aria-label="Add Expense Calculator">
      <div className="card-header">
        <div>
          <h2 className="card-title">{editingExpense ? 'Edit Expense' : 'Expense Calculator'}</h2>
          <span className="card-subtitle">
            {editingExpense
              ? `Updating entry for ${activeMember?.name}`
              : 'Type an amount or math like 45 + 25 or 300 / 2'}
          </span>
        </div>
        {editingExpense && (
          <button
            type="button"
            className="icon-btn"
            onClick={onCancelEdit}
            aria-label="Cancel editing"
            title="Cancel edit"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="amount-box">
          <div className="amount-row">
            <span className="currency-prefix">₹</span>
            <input
              id="expense-amount-input"
              type="text"
              inputMode="decimal"
              className="amount-input"
              placeholder="0"
              value={rawAmount}
              onChange={(e) => setRawAmount(e.target.value)}
              autoComplete="off"
              aria-label="Expense amount or expression"
            />
          </div>
          <div className="calc-preview">
            <span>
              {rawAmount && !evaluated
                ? 'Enter a valid positive number or math expression'
                : 'Supports +, -, *, / directly'}
            </span>
            {isExpression && evaluated !== null && (
              <span className="calc-result-tag">= {formatINR(evaluated)}</span>
            )}
          </div>
        </div>

        <div className="chip-row" aria-label="Quick amount buttons">
          {QUICK_NUDGES.map((val) => (
            <button
              key={val}
              type="button"
              className="nudge-chip"
              onClick={() => handleNudge(val)}
            >
              +₹{val}
            </button>
          ))}
          {rawAmount && (
            <button
              type="button"
              className="nudge-chip clear"
              onClick={() => setRawAmount('')}
            >
              Clear
            </button>
          )}
        </div>

        <div className="form-field">
          <span className="field-label">Category</span>
          <div className="category-grid" role="radiogroup" aria-label="Expense category">
            {DEFAULT_CATEGORIES.map((cat) => {
              const selected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`cat-btn ${selected ? 'selected' : ''}`}
                  onClick={() => setCategory(cat.id)}
                >
                  <span className="cat-icon-badge" style={{ backgroundColor: cat.color }}>
                    <CategoryIcon name={cat.icon} size={13} />
                  </span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="inline-two">
          <div>
            <label className="field-label" htmlFor="expense-note-input">
              Item / Note
            </label>
            <input
              id="expense-note-input"
              type="text"
              className="text-input"
              placeholder="e.g., Chai & puff, Lunch..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={80}
            />
          </div>

          <div>
            <label className="field-label" htmlFor="expense-place-input">
              Shop / Place
            </label>
            <input
              id="expense-place-input"
              type="text"
              list="known-places-list"
              className="text-input"
              placeholder="e.g., Anna Stall, Mall"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              maxLength={40}
            />
            <datalist id="known-places-list">
              {knownPlaces.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="form-field">
          <span className="field-label">Payment Mode</span>
          <div className="segment-control four-col" role="radiogroup" aria-label="Payment mode">
            {PAYMENT_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={paymentMode === mode}
                className={`segment-btn ${paymentMode === mode ? 'active' : ''}`}
                onClick={() => setPaymentMode(mode)}
              >
                {mode === 'Tab' ? 'Shop Tab' : mode}
              </button>
            ))}
          </div>
        </div>

        {paymentMode === 'Tab' && (
          <div className="tab-picker-box">
            <div className="tab-picker-head">
              <span className="field-label" style={{ marginBottom: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Store size={13} /> Month-End Shop Account (Khata)
              </span>
              <button
                type="button"
                className="text-link-btn"
                onClick={() => setAddingShopInline((v) => !v)}
              >
                {addingShopInline ? 'Cancel' : '+ New Shop'}
              </button>
            </div>

            {addingShopInline ? (
              <div className="invite-box" style={{ marginTop: 8 }}>
                <input
                  type="text"
                  className="text-input"
                  placeholder="Shop name (e.g., Corner Tea Stall)"
                  value={newShopName}
                  onChange={(e) => setNewShopName(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: 'auto' }}
                  onClick={handleQuickAddShop}
                >
                  Save
                </button>
              </div>
            ) : (
              <select
                className="select-input"
                style={{ marginTop: 8 }}
                value={effectiveShop?.id || ''}
                onChange={(e) => setSelectedShopId(e.target.value)}
                aria-label="Choose shop for monthly tab"
              >
                {shops.length === 0 && <option value="">Local Shop (add shops in Shop Tabs)</option>}
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <p className="tab-picker-hint">
              Pay later at month-end — won&apos;t deduct from your UPI/Cash wallet until you settle.
            </p>
          </div>
        )}

        <div className="form-field">
          <label className="field-label" htmlFor="expense-date-input">
            Date
          </label>
          <input
            id="expense-date-input"
            type="date"
            className="text-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        <div className="btn-row">
          <button
            id="submit-expense-btn"
            type="submit"
            className="btn-primary"
            disabled={!evaluated}
          >
            {editingExpense ? <Check size={17} /> : <Plus size={17} />}
            {editingExpense
              ? `Save ${evaluated ? formatINR(evaluated) : ''}`
              : paymentMode === 'Tab'
              ? `Add ${evaluated ? formatINR(evaluated) : ''} to Shop Tab`
              : `Log ${evaluated ? formatINR(evaluated) : 'Expense'}`}
          </button>
          {editingExpense && (
            <button type="button" className="btn-secondary" onClick={onCancelEdit}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {!editingExpense && (
        <div className="shortcuts-section">
          <div className="shortcuts-head">
            <span className="field-label" style={{ marginBottom: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Zap size={13} />
              1-Tap Shortcuts ({activeMember?.name})
            </span>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => setEditingShortcuts((v) => !v)}
            >
              <SlidersHorizontal size={12} />
              {editingShortcuts ? 'Done' : 'Customize'}
            </button>
          </div>

          <div className="shortcuts-wrap">
            {shortcuts.map((sc) => (
              <div key={sc.id} style={{ display: 'inline-flex', alignItems: 'center' }}>
                <button
                  type="button"
                  className="shortcut-pill"
                  onClick={() => handleQuickTap(sc)}
                  title={editingShortcuts ? sc.label : `Instant log ${sc.label} (${formatINR(sc.amount)})`}
                >
                  <span>{sc.label}</span>
                  <span className="price">{formatINR(sc.amount)}</span>
                  {sc.paymentMode === 'Tab' && <span className="mode-badge">Tab</span>}
                  {editingShortcuts && (
                    <span
                      className="shortcut-remove"
                      role="button"
                      tabIndex={0}
                      aria-label={`Remove ${sc.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveShortcut(sc.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.stopPropagation();
                          handleRemoveShortcut(sc.id);
                        }
                      }}
                    >
                      <X size={12} />
                    </span>
                  )}
                </button>
              </div>
            ))}
            {shortcuts.length === 0 && (
              <span className="card-subtitle">No shortcuts yet. Click Customize to add your usual spends.</span>
            )}
          </div>

          {editingShortcuts && (
            <div className="shortcut-editor">
              <input
                type="text"
                className="text-input"
                placeholder="Label (e.g. Bus, Tea, Juice)"
                value={newScLabel}
                onChange={(e) => setNewScLabel(e.target.value)}
              />
              <input
                type="text"
                inputMode="decimal"
                className="text-input mono"
                placeholder="₹ Amt"
                value={newScAmount}
                onChange={(e) => setNewScAmount(e.target.value)}
              />
              <select
                className="select-input"
                value={newScCat}
                onChange={(e) => setNewScCat(e.target.value)}
              >
                {DEFAULT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                className="select-input"
                value={newScMode}
                onChange={(e) => setNewScMode(e.target.value)}
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m === 'Tab' ? 'Shop Tab' : m}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-primary"
                style={{ gridColumn: '1 / -1' }}
                onClick={handleAddShortcut}
              >
                <Plus size={14} /> Add Shortcut
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

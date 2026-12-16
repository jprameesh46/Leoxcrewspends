import { useState, useMemo } from 'react';
import { Search, Download, Pencil, Trash2, Wallet, Store, MapPin } from 'lucide-react';
import { DEFAULT_CATEGORIES, PAYMENT_MODES } from '../data/defaults';
import { formatINR, formatFriendlyDate, buildCSV } from '../utils/calc';
import { CategoryIcon } from './CategoryIcon';

export function ExpenseFeed({ activeMember, expenses, onEditExpense, onDeleteExpense }) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');

  const categoryMap = useMemo(() => {
    const map = {};
    DEFAULT_CATEGORIES.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (catFilter !== 'all' && e.category !== catFilter) return false;
        if (modeFilter !== 'all' && (e.paymentMode || 'UPI') !== modeFilter) return false;
        if (q) {
          const catLabel = (categoryMap[e.category]?.label || '').toLowerCase();
          const noteText = (e.note || '').toLowerCase();
          const placeText = `${e.place || ''} ${e.shopName || ''}`.toLowerCase();
          return (
            noteText.includes(q) ||
            placeText.includes(q) ||
            catLabel.includes(q) ||
            String(e.amount).includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }, [expenses, search, catFilter, modeFilter, categoryMap]);

  const grouped = useMemo(() => {
    const groups = [];
    const byDate = {};
    filtered.forEach((item) => {
      const key = item.date || 'Unknown';
      if (!byDate[key]) {
        byDate[key] = { date: key, total: 0, items: [] };
        groups.push(byDate[key]);
      }
      byDate[key].items.push(item);
      byDate[key].total += Number(item.amount || 0);
    });
    return groups;
  }, [filtered]);

  const handleExportCSV = () => {
    const csv = buildCSV(filtered, categoryMap);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (activeMember?.name || 'expenses').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.download = `spendcrew-${safeName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="card" aria-label="Expense History">
      <div className="card-header">
        <div>
          <h2 className="card-title">{activeMember?.name}&apos;s Expense Log</h2>
          <span className="card-subtitle">
            {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
            {filtered.length !== expenses.length ? ` (filtered from ${expenses.length})` : ''}
          </span>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={handleExportCSV}
          disabled={filtered.length === 0}
          title="Download CSV spreadsheet"
        >
          <Download size={14} />
          Export CSV
        </button>
      </div>

      <div className="feed-controls">
        <div className="search-wrap">
          <Search size={15} />
          <input
            type="search"
            className="text-input"
            placeholder="Search item, shop, place, or amount..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search expenses"
          />
        </div>

        <select
          className="select-input filter-select"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All Categories</option>
          {DEFAULT_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          className="select-input filter-select"
          style={{ minWidth: 112 }}
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          aria-label="Filter by payment mode"
        >
          <option value="all">All Modes</option>
          {PAYMENT_MODES.map((m) => (
            <option key={m} value={m}>
              {m === 'Tab' ? 'Shop Tab' : m}
            </option>
          ))}
        </select>
      </div>

      {grouped.length === 0 ? (
        <div className="empty-state">
          <Wallet size={28} strokeWidth={1.6} />
          <p>
            {expenses.length === 0
              ? `No expenses logged for ${activeMember?.name} yet. Add your first spend on the left.`
              : 'No entries match your search or filters.'}
          </p>
        </div>
      ) : (
        <div>
          {grouped.map((group) => (
            <div key={group.date} className="date-group">
              <div className="date-group-head">
                <span>{formatFriendlyDate(group.date)}</span>
                <span className="mono">{formatINR(group.total)}</span>
              </div>

              {group.items.map((item) => {
                const cat = categoryMap[item.category] || {
                  label: 'Other',
                  color: '#64748B',
                  icon: 'MoreHorizontal',
                };
                const isTab = item.paymentMode === 'Tab';
                return (
                  <div key={item.id} className="expense-row">
                    <div className="expense-left">
                      <span
                        className="cat-icon-badge"
                        style={{ backgroundColor: cat.color, width: 32, height: 32, borderRadius: 8 }}
                      >
                        <CategoryIcon name={cat.icon} size={15} />
                      </span>
                      <div className="expense-info">
                        <div className="expense-note">{item.note || cat.label}</div>
                        <div className="expense-meta">
                          <span>{cat.label}</span>
                          {item.place && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              · <MapPin size={10} /> {item.place}
                            </span>
                          )}
                          {item.time && <span>· {item.time}</span>}
                          {isTab ? (
                            <span
                              className={`mode-badge ${item.tabSettled ? 'tab-settled' : 'tab-unpaid'}`}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
                            >
                              <Store size={10} />
                              {item.tabSettled ? 'Tab · Settled' : 'Tab · Pay Month End'}
                            </span>
                          ) : (
                            <span className="mode-badge">{item.paymentMode || 'UPI'}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="expense-right">
                      <span className="expense-amount">{formatINR(item.amount)}</span>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn"
                          onClick={() => onEditExpense(item)}
                          aria-label={`Edit ${item.note}`}
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="row-icon-btn delete"
                          onClick={() => onDeleteExpense(item.id)}
                          aria-label={`Delete ${item.note}`}
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

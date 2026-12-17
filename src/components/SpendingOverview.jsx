import { useState, useMemo } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { DEFAULT_CATEGORIES } from '../data/defaults';
import { SpendingWheel } from './SpendingWheel';
import {
  formatINR,
  toLocalDateKey,
  isWithinLastDays,
  isSameMonth,
  getLastNDaysKeys,
} from '../utils/calc';

const PERIODS = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: '7 Days' },
  { id: 'month', label: 'Month' },
  { id: 'all', label: 'All' },
];

export function SpendingOverview({ activeMember, expenses, onOpenProfileSettings }) {
  const [period, setPeriod] = useState('month');
  const todayKey = toLocalDateKey(new Date());

  const categoryMap = useMemo(() => {
    const map = {};
    DEFAULT_CATEGORIES.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, []);

  const todayTotal = useMemo(
    () =>
      expenses
        .filter((e) => e.date === todayKey)
        .reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [expenses, todayKey]
  );

  const monthTotal = useMemo(
    () =>
      expenses
        .filter((e) => e.date && isSameMonth(e.date))
        .reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [expenses]
  );

  const filteredByPeriod = useMemo(() => {
    if (period === 'today') return expenses.filter((e) => e.date === todayKey);
    if (period === 'week') return expenses.filter((e) => e.date && isWithinLastDays(e.date, 7));
    if (period === 'month') return expenses.filter((e) => e.date && isSameMonth(e.date));
    return expenses;
  }, [expenses, period, todayKey]);

  const periodTotal = useMemo(
    () => filteredByPeriod.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [filteredByPeriod]
  );

  const paymentSplit = useMemo(() => {
    let upi = 0;
    let cash = 0;
    let card = 0;
    let tab = 0;
    filteredByPeriod.forEach((e) => {
      const amt = Number(e.amount || 0);
      if (e.paymentMode === 'Cash') cash += amt;
      else if (e.paymentMode === 'Card') card += amt;
      else if (e.paymentMode === 'Tab') tab += amt;
      else upi += amt;
    });
    return { upi, cash, card, tab };
  }, [filteredByPeriod]);

  const uniqueActiveDays = useMemo(() => {
    const set = new Set(filteredByPeriod.map((e) => e.date).filter(Boolean));
    return Math.max(set.size, 1);
  }, [filteredByPeriod]);

  const dailyAvg = periodTotal / uniqueActiveDays;

  // Last 7 days bar chart data
  const last7Days = useMemo(() => {
    const days = getLastNDaysKeys(7);
    const totals = {};
    expenses.forEach((e) => {
      if (e.date) {
        totals[e.date] = (totals[e.date] || 0) + Number(e.amount || 0);
      }
    });
    const rows = days.map((d) => ({
      ...d,
      total: totals[d.key] || 0,
      isToday: d.key === todayKey,
    }));
    const maxVal = Math.max(...rows.map((r) => r.total), 1);
    return { rows, maxVal };
  }, [expenses, todayKey]);

  // Category breakdown for selected period
  const categoryBreakdown = useMemo(() => {
    const totals = {};
    filteredByPeriod.forEach((e) => {
      const cat = e.category || 'other';
      totals[cat] = (totals[cat] || 0) + Number(e.amount || 0);
    });
    return Object.entries(totals)
      .map(([id, total]) => ({
        id,
        label: categoryMap[id]?.label || 'Other',
        color: categoryMap[id]?.color || '#64748B',
        total,
        pct: periodTotal > 0 ? Math.round((total / periodTotal) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredByPeriod, categoryMap, periodTotal]);

  const dailyBudget = Number(activeMember?.dailyBudget) || 350;
  const monthlyBudget = Number(activeMember?.monthlyBudget) || 8000;
  const dailyPct = Math.min(Math.round((todayTotal / dailyBudget) * 100), 100);
  const dailyState =
    todayTotal > dailyBudget ? 'over' : todayTotal >= dailyBudget * 0.8 ? 'warn' : 'ok';
  const remainingToday = dailyBudget - todayTotal;

  return (
    <section className="card" aria-label="Spending Summary">
      <div className="budget-hero">
        <div>
          <span className="card-subtitle">Spent Today ({activeMember?.name})</span>
          <div className="big-amount">{formatINR(todayTotal)}</div>
        </div>
        <div className="budget-meta">
          <button
            type="button"
            className="text-link-btn"
            onClick={onOpenProfileSettings}
            style={{ marginLeft: 'auto', marginBottom: 4 }}
          >
            <SlidersHorizontal size={12} />
            Edit budgets
          </button>
          <div className="mono" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
            Daily limit: {formatINR(dailyBudget)}
          </div>
          <div>
            This month: <span className="mono">{formatINR(monthTotal)}</span> /{' '}
            <span className="mono">{formatINR(monthlyBudget)}</span>
          </div>
        </div>
      </div>

      <div className="progress-track" role="progressbar" aria-valuenow={dailyPct} aria-valuemin={0} aria-valuemax={100}>
        <div
          className={`progress-fill ${dailyState === 'over' ? 'over' : dailyState === 'warn' ? 'warn' : ''}`}
          style={{ width: `${dailyPct}%` }}
        />
      </div>
      <div className="budget-foot">
        <span>
          {remainingToday >= 0
            ? `${formatINR(remainingToday)} left in today's budget`
            : `${formatINR(Math.abs(remainingToday))} over today's budget`}
        </span>
        <span className="mono">{Math.round((todayTotal / dailyBudget) * 100)}%</span>
      </div>

      <div className="card-header" style={{ marginBottom: 12 }}>
        <h2 className="card-title">Breakdown</h2>
        <div className="period-tabs" role="tablist" aria-label="Time period filter">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={period === p.id}
              className={`period-tab ${period === p.id ? 'active' : ''}`}
              onClick={() => setPeriod(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="metrics-strip">
        <div className="metric-item">
          <span className="label">Period Total</span>
          <span className="val">{formatINR(periodTotal)}</span>
          <span className="sub">{filteredByPeriod.length} entries</span>
        </div>
        <div className="metric-item">
          <span className="label">Avg / Active Day</span>
          <span className="val">{formatINR(Math.round(dailyAvg))}</span>
          <span className="sub">{uniqueActiveDays} day{uniqueActiveDays > 1 ? 's' : ''}</span>
        </div>
        <div className="metric-item">
          <span className="label">UPI vs Cash</span>
          <span className="val">{formatINR(paymentSplit.upi)}</span>
          <span className="sub">
            Cash {formatINR(paymentSplit.cash)}
            {paymentSplit.tab > 0 ? ` · Tab ${formatINR(paymentSplit.tab)}` : ''}
            {paymentSplit.card > 0 ? ` · Card ${formatINR(paymentSplit.card)}` : ''}
          </span>
        </div>
      </div>

      <div className="charts-split">
        <div>
          <h3 className="sub-heading">Last 7 Days</h3>
          <div className="bar-chart" aria-label="Last 7 days spending bar chart">
            {last7Days.rows.map((day) => {
              const heightPct = day.total > 0 ? Math.max((day.total / last7Days.maxVal) * 100, 8) : 0;
              return (
                <div
                  key={day.key}
                  className="bar-col"
                  title={`${day.shortDay} ${day.dayNum}: ${formatINR(day.total)}`}
                >
                  <span className="bar-value">{day.total > 0 ? `₹${Math.round(day.total)}` : ''}</span>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${day.isToday ? 'today' : ''}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="bar-day">{day.isToday ? 'Now' : day.shortDay.slice(0, 2)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="sub-heading">Spending Wheel</h3>
          <SpendingWheel
            breakdown={categoryBreakdown}
            total={periodTotal}
            score={Math.max(0, 100 - Math.min(100, Math.round((todayTotal / dailyBudget) * 100)))}
          />
          {categoryBreakdown.length > 0 && (
            <div className="cat-breakdown" style={{ marginTop: 12 }}>
              {categoryBreakdown.slice(0, 4).map((cat) => (
                <div key={cat.id}>
                  <div className="cat-row-top">
                    <span className="cat-row-name">
                      <span className="cat-dot" style={{ backgroundColor: cat.color }} />
                      {cat.label}
                    </span>
                    <span className="mono" style={{ fontWeight: 600 }}>
                      {formatINR(cat.total)}{' '}
                      <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({cat.pct}%)</span>
                    </span>
                  </div>
                  <div className="cat-bar-track">
                    <div
                      className="cat-bar-fill"
                      style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

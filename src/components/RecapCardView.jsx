import { useState, useMemo } from 'react';
import { Download, Copy, Check, Smartphone, Share2, Flame, Store, PiggyBank } from 'lucide-react';
import { DEFAULT_CATEGORIES } from '../data/defaults';
import { formatINR, getLastNDaysKeys } from '../utils/calc';

function getCurrentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function RecapCardView({ activeMember, expenses, installPrompt, onInstallApp }) {
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthValue());
  const [copiedText, setCopiedText] = useState(false);

  const categoryMap = useMemo(() => {
    const map = {};
    DEFAULT_CATEGORIES.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, []);

  const stats = useMemo(() => {
    const monthExpenses = expenses.filter((e) => (e.date || '').startsWith(selectedMonth));
    const total = monthExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);

    let upi = 0;
    let cash = 0;
    let card = 0;
    let tabTotal = 0;
    let unpaidTab = 0;

    const catTotals = {};
    const placeTotals = {};
    const activeDates = new Set();

    monthExpenses.forEach((e) => {
      const amt = Number(e.amount || 0);
      if (e.date) activeDates.add(e.date);
      if (e.paymentMode === 'Cash') cash += amt;
      else if (e.paymentMode === 'Card') card += amt;
      else if (e.paymentMode === 'Tab') {
        tabTotal += amt;
        if (!e.tabSettled) unpaidTab += amt;
      } else {
        upi += amt;
      }

      const cat = e.category || 'other';
      catTotals[cat] = (catTotals[cat] || 0) + amt;

      const spot = (e.place || e.shopName || '').trim();
      if (spot) placeTotals[spot] = (placeTotals[spot] || 0) + amt;
    });

    const topCategories = Object.entries(catTotals)
      .map(([id, amount]) => ({
        id,
        label: categoryMap[id]?.label || 'Other',
        color: categoryMap[id]?.color || '#64748B',
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const topSpotEntry = Object.entries(placeTotals).sort((a, b) => b[1] - a[1])[0] || null;

    // 7-day under-budget streak
    const dailyBudget = Number(activeMember?.dailyBudget) || 350;
    const last7 = getLastNDaysKeys(7);
    const byDate = {};
    expenses.forEach((e) => {
      if (e.date) byDate[e.date] = (byDate[e.date] || 0) + Number(e.amount || 0);
    });
    let streak = 0;
    for (let i = last7.length - 1; i >= 0; i--) {
      if ((byDate[last7[i].key] || 0) <= dailyBudget) streak++;
      else break;
    }

    const totalSavedGoals = (activeMember?.goals || []).reduce((s, g) => s + Number(g.saved || 0), 0);

    return {
      monthExpenses,
      total,
      upi,
      cash,
      card,
      tabTotal,
      unpaidTab,
      activeDayCount: Math.max(activeDates.size, 1),
      topCategories,
      topSpot: topSpotEntry ? { name: topSpotEntry[0], amount: topSpotEntry[1] } : null,
      streak,
      totalSavedGoals,
    };
  }, [expenses, selectedMonth, categoryMap, activeMember]);

  const monthlyBudget = Number(activeMember?.monthlyBudget) || 8000;
  const budgetPct = Math.min(100, Math.round((stats.total / Math.max(monthlyBudget, 1)) * 100));
  const monthLabel = formatMonthLabel(selectedMonth);

  const handleCopyWhatsAppText = async () => {
    const lines = [
      `SpendCrew Monthly Recap — ${monthLabel}`,
      `Member: ${activeMember?.name}`,
      `Total Spent: ${formatINR(stats.total)} / ${formatINR(monthlyBudget)} (${budgetPct}%)`,
      `Entries: ${stats.monthExpenses.length} · Under-budget streak: ${stats.streak} days`,
      stats.topCategories[0]
        ? `Top Category: ${stats.topCategories[0].label} (${formatINR(stats.topCategories[0].amount)})`
        : null,
      stats.topSpot ? `Top Spot: ${stats.topSpot.name} (${formatINR(stats.topSpot.amount)})` : null,
      stats.unpaidTab > 0 ? `Pending Month-End Shop Tabs: ${formatINR(stats.unpaidTab)}` : null,
      stats.totalSavedGoals > 0 ? `Savings Jars Total: ${formatINR(stats.totalSavedGoals)}` : null,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleDownloadPNG = () => {
    const canvas = document.createElement('canvas');
    const W = 1080;
    const H = 1220;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Evervault obsidian background + ultraviolet horizon glow
    ctx.fillStyle = '#060714';
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H * 1.02, 40, W / 2, H * 0.92, 680);
    glow.addColorStop(0, 'rgba(139, 92, 246, 0.58)');
    glow.addColorStop(0.5, 'rgba(99, 40, 255, 0.22)');
    glow.addColorStop(1, 'rgba(6, 7, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Subtle top ultraviolet accent hairline
    ctx.fillStyle = '#7c4dff';
    ctx.fillRect(0, 0, W, 10);

    // Brand header
    ctx.fillStyle = '#7c4dff';
    ctx.beginPath();
    ctx.roundRect(72, 76, 56, 56, 14);
    ctx.fill();

    ctx.fillStyle = '#ececfb';
    ctx.font = '800 32px sans-serif';
    ctx.fillText('₹', 91, 115);

    ctx.fillStyle = '#ececfb';
    ctx.font = '800 32px sans-serif';
    ctx.fillText('SpendCrew', 146, 108);

    ctx.fillStyle = '#a8acd0';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(`Monthly Recap · ${monthLabel}`, 146, 138);

    // Member card
    ctx.fillStyle = 'rgba(18, 21, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(72, 178, W - 144, 240, 24);
    ctx.fill();

    ctx.fillStyle = '#a8acd0';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(`${activeMember?.name || 'Member'}'s Total Spend`, 112, 232);

    ctx.fillStyle = '#ececfb';
    ctx.font = '800 76px monospace';
    ctx.fillText(formatINR(stats.total), 112, 318);

    ctx.fillStyle = '#a78bfa';
    ctx.font = '600 23px sans-serif';
    ctx.fillText(
      `${budgetPct}% of ${formatINR(monthlyBudget)} monthly budget  ·  ${stats.monthExpenses.length} entries`,
      112,
      374
    );

    // 3 Stat Tiles
    const tiles = [
      { label: '7-DAY STREAK', value: `${stats.streak} days` },
      { label: 'PENDING TABS', value: formatINR(stats.unpaidTab) },
      { label: 'SAVINGS JARS', value: formatINR(stats.totalSavedGoals) },
    ];
    const tileW = (W - 144 - 32) / 3;
    tiles.forEach((t, i) => {
      const x = 72 + i * (tileW + 16);
      ctx.fillStyle = '#1e232a';
      ctx.beginPath();
      ctx.roundRect(x, 444, tileW, 138, 20);
      ctx.fill();

      ctx.fillStyle = '#9aa3b2';
      ctx.font = '700 18px sans-serif';
      ctx.fillText(t.label, x + 28, 490);

      ctx.fillStyle = '#f2f4f7';
      ctx.font = '700 34px monospace';
      ctx.fillText(t.value, x + 28, 546);
    });

    // Top Categories Block
    ctx.fillStyle = '#1e232a';
    ctx.beginPath();
    ctx.roundRect(72, 610, W - 144, 390, 24);
    ctx.fill();

    ctx.fillStyle = '#9aa3b2';
    ctx.font = '700 20px sans-serif';
    ctx.fillText('TOP CATEGORIES', 112, 664);

    const topCats = stats.topCategories.slice(0, 4);
    if (topCats.length === 0) {
      ctx.fillStyle = '#9aa3b2';
      ctx.font = '500 24px sans-serif';
      ctx.fillText('No expenses recorded in this month.', 112, 730);
    } else {
      topCats.forEach((c, idx) => {
        const y = 716 + idx * 68;
        ctx.fillStyle = '#f2f4f7';
        ctx.font = '600 24px sans-serif';
        ctx.fillText(c.label, 112, y);

        ctx.fillStyle = '#f2f4f7';
        ctx.font = '700 24px monospace';
        const valText = `${formatINR(c.amount)} (${c.pct}%)`;
        const w = ctx.measureText(valText).width;
        ctx.fillText(valText, W - 112 - w, y);

        // Bar track
        ctx.fillStyle = '#2a313b';
        ctx.beginPath();
        ctx.roundRect(112, y + 14, W - 224, 14, 7);
        ctx.fill();

        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.roundRect(112, y + 14, Math.max(20, ((W - 224) * c.pct) / 100), 14, 7);
        ctx.fill();
      });
    }

    // Footer spot & branding
    ctx.fillStyle = '#9aa3b2';
    ctx.font = '600 22px sans-serif';
    const spotLine = stats.topSpot
      ? `Top Hangout Spot: ${stats.topSpot.name} (${formatINR(stats.topSpot.amount)})`
      : 'Tracked daily with SpendCrew';
    ctx.fillText(spotLine, 72, 1080);

    ctx.fillStyle = '#6f7887';
    ctx.font = '500 20px sans-serif';
    ctx.fillText('spendcrew · personal crew tracker', 72, 1142);

    const link = document.createElement('a');
    const safeName = (activeMember?.name || 'recap').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `spendcrew-recap-${safeName}-${selectedMonth}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="two-col-cards" style={{ alignItems: 'start' }}>
      {/* Visual Shareable Monthly Recap Card */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Share2 size={16} /> Monthly Summary Card
            </h2>
            <span className="card-subtitle">Download as PNG or copy for your WhatsApp crew chat</span>
          </div>
          <input
            type="month"
            className="text-input mono"
            style={{ width: 'auto' }}
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Select recap month"
          />
        </div>

        <div className="recap-poster" id="monthly-recap-card">
          <div className="recap-poster-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="brand-mark">₹</span>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>SpendCrew Recap</div>
                <div style={{ fontSize: 12, opacity: 0.72 }}>{monthLabel}</div>
              </div>
            </div>
            <span className="recap-member-tag">{activeMember?.name}</span>
          </div>

          <div className="recap-hero-num">{formatINR(stats.total)}</div>
          <div style={{ fontSize: 12.5, opacity: 0.78, marginBottom: 16 }}>
            {budgetPct}% of {formatINR(monthlyBudget)} monthly budget · {stats.monthExpenses.length} entries
          </div>

          <div className="recap-mini-grid">
            <div className="recap-mini-tile">
              <Flame size={14} />
              <span className="recap-mini-label">Streak</span>
              <strong className="mono">{stats.streak} days</strong>
            </div>
            <div className="recap-mini-tile">
              <Store size={14} />
              <span className="recap-mini-label">Unpaid Tabs</span>
              <strong className="mono">{formatINR(stats.unpaidTab)}</strong>
            </div>
            <div className="recap-mini-tile">
              <PiggyBank size={14} />
              <span className="recap-mini-label">Goal Jars</span>
              <strong className="mono">{formatINR(stats.totalSavedGoals)}</strong>
            </div>
          </div>

          {stats.topCategories.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', opacity: 0.65, marginBottom: 8 }}>
                TOP CATEGORIES
              </div>
              {stats.topCategories.slice(0, 3).map((c) => (
                <div key={c.id} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                    <span>{c.label}</span>
                    <span className="mono">
                      {formatINR(c.amount)} ({c.pct}%)
                    </span>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${c.pct}%`, background: c.color, borderRadius: 99 }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {stats.topSpot && (
            <div className="recap-spot-foot">
              Most visited spot: <strong>{stats.topSpot.name}</strong> ({formatINR(stats.topSpot.amount)})
            </div>
          )}
        </div>

        <div className="btn-row" style={{ marginTop: 14 }}>
          <button id="download-recap-png-btn" type="button" className="btn-primary" onClick={handleDownloadPNG}>
            <Download size={15} /> Download PNG Card
          </button>
          <button
            id="copy-recap-text-btn"
            type="button"
            className="btn-secondary"
            style={{ whiteSpace: 'nowrap' }}
            onClick={handleCopyWhatsAppText}
          >
            {copiedText ? <Check size={15} /> : <Copy size={15} />}
            {copiedText ? 'Copied!' : 'Copy Text'}
          </button>
        </div>
      </section>

      {/* Installable Mobile PWA Card */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Smartphone size={16} /> Install as Mobile App (PWA)
            </h2>
            <span className="card-subtitle">
              All 6–8 friends can pin SpendCrew to their phone home screen like a native app
            </span>
          </div>
        </div>

        {installPrompt ? (
          <button type="button" className="btn-primary" style={{ marginBottom: 14 }} onClick={onInstallApp}>
            <Smartphone size={16} /> Install SpendCrew on This Device
          </button>
        ) : (
          <div className="info-banner">
            <strong>Ready for Home Screen Install</strong> — SpendCrew includes an offline service
            worker and web app manifest. Once hosted on Vercel, Netlify, or Firebase Hosting, open
            your live URL on any phone:
          </div>
        )}

        <div className="pwa-steps">
          <div className="pwa-step">
            <span className="rank-num top">1</span>
            <div>
              <strong>Android (Chrome)</strong>
              <p className="card-subtitle" style={{ margin: '2px 0 0' }}>
                Tap the three-dot menu <strong>⋮</strong> → <strong>Add to Home screen</strong> → <strong>Install</strong>.
              </p>
            </div>
          </div>

          <div className="pwa-step">
            <span className="rank-num top">2</span>
            <div>
              <strong>iPhone (Safari)</strong>
              <p className="card-subtitle" style={{ margin: '2px 0 0' }}>
                Tap the <strong>Share</strong> icon → scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
            </div>
          </div>

          <div className="pwa-step">
            <span className="rank-num top">3</span>
            <div>
              <strong>Share Live Room with Friends</strong>
              <p className="card-subtitle" style={{ margin: '2px 0 0' }}>
                Click <strong>Local Demo / Cloud Sync</strong> in the top bar → connect Firebase →
                copy the single Invite Link and drop it in your WhatsApp group.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

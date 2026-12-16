import { useState } from 'react';
import { UserPlus, Cloud, Store, Wallet, Sparkles } from 'lucide-react';
import { AVATAR_COLORS } from '../data/defaults';

export function WelcomeSetup({ syncMode, onCreateFirstMember, onOpenCloudSync }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(AVATAR_COLORS[0]);
  const [dailyBudget, setDailyBudget] = useState('300');
  const [monthlyBudget, setMonthlyBudget] = useState('8000');
  const [upiStarting, setUpiStarting] = useState('');
  const [cashStarting, setCashStarting] = useState('');
  const [firstShop, setFirstShop] = useState('');
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onCreateFirstMember({
        name: name.trim(),
        color,
        dailyBudget: Number(dailyBudget) || 300,
        monthlyBudget: Number(monthlyBudget) || 8000,
        upiStarting: Number(upiStarting) || 0,
        cashStarting: Number(cashStarting) || 0,
        firstShop: firstShop.trim(),
        pin: pin.replace(/\D/g, '').slice(0, 4),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="welcome-wrap" aria-label="Create your first profile">
      <div className="card welcome-card">
        <div className="welcome-head">
          <div className="brand-mark" style={{ width: 42, height: 42, fontSize: 20 }}>
            ₹
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: '-0.025em' }}>
              Welcome to SpendCrew
            </h1>
            <p className="card-subtitle" style={{ margin: '3px 0 0' }}>
              Start fresh with your own profile, then add your 6–8 friends anytime.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="field-label" htmlFor="welcome-name-input">
              Your Name
            </label>
            <input
              id="welcome-name-input"
              type="text"
              className="text-input"
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              required
              autoFocus
            />
          </div>

          <div className="form-field">
            <span className="field-label">Profile Color</span>
            <div className="color-swatches">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`swatch ${color === c ? 'selected' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="inline-two">
            <div>
              <label className="field-label" htmlFor="welcome-daily-budget">
                Daily Budget (₹)
              </label>
              <input
                id="welcome-daily-budget"
                type="number"
                min="0"
                className="text-input mono"
                value={dailyBudget}
                onChange={(e) => setDailyBudget(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="welcome-monthly-budget">
                Monthly Budget (₹)
              </label>
              <input
                id="welcome-monthly-budget"
                type="number"
                min="0"
                className="text-input mono"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
              />
            </div>
          </div>

          <div className="inline-two">
            <div>
              <label className="field-label" htmlFor="welcome-upi-start" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Wallet size={12} /> Starting UPI Balance (₹, optional)
              </label>
              <input
                id="welcome-upi-start"
                type="number"
                min="0"
                className="text-input mono"
                placeholder="0"
                value={upiStarting}
                onChange={(e) => setUpiStarting(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="welcome-cash-start">
                Starting Cash in Hand (₹, optional)
              </label>
              <input
                id="welcome-cash-start"
                type="number"
                min="0"
                className="text-input mono"
                placeholder="0"
                value={cashStarting}
                onChange={(e) => setCashStarting(e.target.value)}
              />
            </div>
          </div>

          <div className="inline-two">
            <div>
              <label className="field-label" htmlFor="welcome-shop" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Store size={12} /> Month-End Tab Shop (optional)
              </label>
              <input
                id="welcome-shop"
                type="text"
                className="text-input"
                placeholder="e.g., Tea stall or canteen"
                value={firstShop}
                onChange={(e) => setFirstShop(e.target.value)}
                maxLength={36}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="welcome-pin">
                4-Digit Privacy PIN (optional)
              </label>
              <input
                id="welcome-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                className="text-input mono"
                placeholder="Leave blank for none"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
            </div>
          </div>

          <button
            id="welcome-create-btn"
            type="submit"
            className="btn-primary"
            disabled={!name.trim() || submitting}
          >
            <UserPlus size={16} />
            {submitting ? 'Creating Profile...' : 'Start Tracking'}
          </button>
        </form>

        <div className="divider" />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span className="card-subtitle" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} />
            {syncMode === 'cloud'
              ? 'Connected to live Firebase room — profiles sync across all phones.'
              : 'Want 6–8 friends to sync live across phones?'}
          </span>
          <button type="button" className="btn-secondary" onClick={onOpenCloudSync}>
            <Cloud size={14} />
            {syncMode === 'cloud' ? 'Room & Invite Link' : 'Connect Firebase Sync'}
          </button>
        </div>
      </div>
    </section>
  );
}

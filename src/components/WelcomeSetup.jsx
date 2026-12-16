import { useState } from 'react';
import { UserPlus, Lock, Cloud, Sparkles } from 'lucide-react';
import { AVATAR_COLORS } from '../data/defaults';

export function WelcomeSetup({
  members = [],
  syncMode,
  onSelectMember,
  onCreateMember,
  onOpenCloudSync,
}) {
  const [showCreate, setShowCreate] = useState(members.length === 0);
  const [name, setName] = useState('');
  const [color, setColor] = useState(AVATAR_COLORS[members.length % AVATAR_COLORS.length]);
  const [dailyBudget, setDailyBudget] = useState('300');
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isFormVisible = members.length === 0 || showCreate;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onCreateMember({
        name: name.trim(),
        color,
        dailyBudget: Number(dailyBudget) || 300,
        monthlyBudget: (Number(dailyBudget) || 300) * 30,
        pin: pin.replace(/\D/g, '').slice(0, 4),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="welcome-wrap" aria-label="Select or create your profile">
      <div className="card welcome-card">
        <div className="welcome-head">
          <div className="brand-mark" style={{ width: 42, height: 42, fontSize: 20 }}>
            ₹
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: '-0.025em' }}>
              {members.length > 0 ? 'Who is tracking?' : 'Welcome to SpendCrew'}
            </h1>
            <p className="card-subtitle" style={{ margin: '3px 0 0' }}>
              {members.length > 0
                ? 'Pick your profile or create a new one for yourself.'
                : 'Create your profile to start tracking daily spends.'}
            </p>
          </div>
        </div>

        {members.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <div className="field-label" style={{ marginBottom: 8 }}>
              Crew Profiles ({members.length})
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="btn-secondary"
                  style={{
                    justifyContent: 'flex-start',
                    padding: '10px 12px',
                    gap: 10,
                    width: '100%',
                  }}
                  onClick={() => onSelectMember(m)}
                >
                  <span className="avatar-dot" style={{ backgroundColor: m.color }}>
                    {m.name.slice(0, 1)}
                  </span>
                  <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {m.name}
                  </span>
                  {m.pin && <Lock size={12} style={{ marginLeft: 'auto', opacity: 0.7 }} />}
                </button>
              ))}
            </div>

            {!showCreate && (
              <button
                type="button"
                className="btn-primary"
                style={{ marginTop: 14 }}
                onClick={() => setShowCreate(true)}
              >
                <UserPlus size={16} />
                + New Friend Profile
              </button>
            )}
          </div>
        )}

        {isFormVisible && (
          <form onSubmit={handleSubmit}>
            {members.length > 0 && <div className="divider" />}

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
                autoFocus={members.length === 0}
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
                <label className="field-label" htmlFor="welcome-pin">
                  4-Digit PIN (optional)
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

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                id="welcome-create-btn"
                type="submit"
                className="btn-primary"
                disabled={!name.trim() || submitting}
              >
                <UserPlus size={16} />
                {submitting ? 'Creating...' : 'Start Tracking'}
              </button>
              {members.length > 0 && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        <div className="divider" />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span className="card-subtitle" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} />
            {syncMode === 'cloud'
              ? 'Live Firebase room — everyone gets their own private ledger.'
              : 'Connect Firebase to sync across your friends’ phones.'}
          </span>
          <button type="button" className="btn-secondary" onClick={onOpenCloudSync}>
            <Cloud size={14} />
            {syncMode === 'cloud' ? 'Room & Invite' : 'Connect Sync'}
          </button>
        </div>
      </div>
    </section>
  );
}

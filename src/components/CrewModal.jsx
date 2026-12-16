import { useState, useEffect } from 'react';
import { X, Plus, Lock, Trash2, Check, UserPlus } from 'lucide-react';
import { AVATAR_COLORS } from '../data/defaults';
import { formatINR, toLocalDateKey } from '../utils/calc';

export function CrewModal({
  isOpen,
  initialTab = 'crew',
  members,
  expenses,
  activeMember,
  onClose,
  onSelectMember,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
}) {
  const [tab, setTab] = useState(initialTab); // 'crew' | 'edit' | 'add'

  // Add friend form state
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(AVATAR_COLORS[0]);
  const [newDaily, setNewDaily] = useState('350');
  const [newMonthly, setNewMonthly] = useState('8000');
  const [newPin, setNewPin] = useState('');

  // Edit active member form state
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(AVATAR_COLORS[0]);
  const [editDaily, setEditDaily] = useState('350');
  const [editMonthly, setEditMonthly] = useState('8000');
  const [editPin, setEditPin] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setConfirmDelete(false);
      setNewColor(AVATAR_COLORS[members.length % AVATAR_COLORS.length]);
    }
  }, [isOpen, initialTab, members.length]);

  useEffect(() => {
    if (activeMember) {
      setEditName(activeMember.name || '');
      setEditColor(activeMember.color || AVATAR_COLORS[0]);
      setEditDaily(String(activeMember.dailyBudget || 350));
      setEditMonthly(String(activeMember.monthlyBudget || 8000));
      setEditPin(activeMember.pin || '');
      setConfirmDelete(false);
    }
  }, [activeMember]);

  if (!isOpen) return null;

  const todayKey = toLocalDateKey(new Date());

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await onAddMember({
      name: newName.trim(),
      color: newColor,
      dailyBudget: Number(newDaily) || 350,
      monthlyBudget: Number(newMonthly) || 8000,
      pin: newPin.replace(/\D/g, '').slice(0, 4),
    });
    setNewName('');
    setNewPin('');
    onClose();
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!activeMember || !editName.trim()) return;
    await onUpdateMember(activeMember.id, {
      name: editName.trim(),
      color: editColor,
      dailyBudget: Number(editDaily) || 350,
      monthlyBudget: Number(editMonthly) || 8000,
      pin: editPin.replace(/\D/g, '').slice(0, 4),
    });
    onClose();
  };

  const handleDelete = async () => {
    if (!activeMember) return;
    const deleted = await onDeleteMember(activeMember.id);
    if (deleted) onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Manage Crew Profiles" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Crew & Profiles ({members.length})</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div className="segment-control" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`segment-btn ${tab === 'crew' ? 'active' : ''}`}
            onClick={() => setTab('crew')}
          >
            All Members
          </button>
          <button
            type="button"
            className={`segment-btn ${tab === 'edit' ? 'active' : ''}`}
            onClick={() => setTab('edit')}
          >
            Edit {activeMember?.name}
          </button>
          <button
            type="button"
            className={`segment-btn ${tab === 'add' ? 'active' : ''}`}
            onClick={() => setTab('add')}
          >
            + Add Friend
          </button>
        </div>

        {tab === 'crew' && (
          <div>
            <p className="card-subtitle" style={{ marginTop: 0, marginBottom: 12 }}>
              Each friend gets their own separate personal expense log and budgets inside this shared app.
            </p>
            <div className="crew-list">
              {members.map((m) => {
                const isActive = m.id === activeMember?.id;
                const count = expenses.filter((e) => e.memberId === m.id).length;
                const todaySum = expenses
                  .filter((e) => e.memberId === m.id && e.date === todayKey)
                  .reduce((s, e) => s + Number(e.amount || 0), 0);

                return (
                  <div key={m.id} className={`crew-item ${isActive ? 'active' : ''}`}>
                    <div className="crew-item-left">
                      <span className="avatar-dot avatar-lg" style={{ backgroundColor: m.color }}>
                        {m.name.slice(0, 1)}
                      </span>
                      <div>
                        <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                          {m.name}
                          {m.pin && <Lock size={12} title="PIN protected" />}
                          {isActive && (
                            <span className="mode-badge" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>
                              Active
                            </span>
                          )}
                        </div>
                        <div className="card-subtitle">
                          {m.pin && !isActive
                            ? 'PIN protected'
                            : `${count} ${count === 1 ? 'entry' : 'entries'} · Today ${formatINR(todaySum)}`}
                        </div>
                      </div>
                    </div>

                    {!isActive && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => {
                          onSelectMember(m);
                          onClose();
                        }}
                      >
                        Switch
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <button type="button" className="btn-primary" onClick={() => setTab('add')}>
              <UserPlus size={16} /> Add Another Friend
            </button>
          </div>
        )}

        {tab === 'edit' && activeMember && (
          <form onSubmit={handleEditSubmit}>
            <div className="form-field">
              <label className="field-label" htmlFor="edit-member-name">
                Display Name
              </label>
              <input
                id="edit-member-name"
                type="text"
                className="text-input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={30}
                required
              />
            </div>

            <div className="form-field">
              <span className="field-label">Profile Color</span>
              <div className="color-swatches">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`swatch ${editColor === c ? 'selected' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setEditColor(c)}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>

            <div className="inline-two">
              <div>
                <label className="field-label" htmlFor="edit-daily-budget">
                  Daily Budget (₹)
                </label>
                <input
                  id="edit-daily-budget"
                  type="number"
                  min="50"
                  className="text-input mono"
                  value={editDaily}
                  onChange={(e) => setEditDaily(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-monthly-budget">
                  Monthly Budget (₹)
                </label>
                <input
                  id="edit-monthly-budget"
                  type="number"
                  min="500"
                  className="text-input mono"
                  value={editMonthly}
                  onChange={(e) => setEditMonthly(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label className="field-label" htmlFor="edit-member-pin">
                Optional 4-Digit Privacy PIN (leave blank for none)
              </label>
              <input
                id="edit-member-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                className="text-input mono"
                placeholder="e.g. 1234"
                value={editPin}
                onChange={(e) => setEditPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
            </div>

            <button type="submit" className="btn-primary" style={{ marginBottom: 14 }}>
              <Check size={16} /> Save Changes
            </button>

            {members.length > 1 && (
              <>
                <div className="divider" />
                {!confirmDelete ? (
                  <button
                    type="button"
                    className="btn-danger"
                    style={{ width: '100%' }}
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={15} /> Remove {activeMember.name} &amp; their entries
                  </button>
                ) : (
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn-danger"
                      style={{ flex: 1 }}
                      onClick={handleDelete}
                    >
                      Confirm Remove
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </>
            )}
          </form>
        )}

        {tab === 'add' && (
          <form onSubmit={handleAddSubmit}>
            <div className="form-field">
              <label className="field-label" htmlFor="new-member-name">
                Friend&apos;s Name
              </label>
              <input
                id="new-member-name"
                type="text"
                className="text-input"
                placeholder="e.g., Rahul, Deepa, Sanjay..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={30}
                required
              />
            </div>

            <div className="form-field">
              <span className="field-label">Profile Color</span>
              <div className="color-swatches">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`swatch ${newColor === c ? 'selected' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setNewColor(c)}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>

            <div className="inline-two">
              <div>
                <label className="field-label" htmlFor="new-daily-budget">
                  Daily Budget (₹)
                </label>
                <input
                  id="new-daily-budget"
                  type="number"
                  min="50"
                  className="text-input mono"
                  value={newDaily}
                  onChange={(e) => setNewDaily(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="new-monthly-budget">
                  Monthly Budget (₹)
                </label>
                <input
                  id="new-monthly-budget"
                  type="number"
                  min="500"
                  className="text-input mono"
                  value={newMonthly}
                  onChange={(e) => setNewMonthly(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label className="field-label" htmlFor="new-member-pin">
                Optional 4-Digit PIN
              </label>
              <input
                id="new-member-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                className="text-input mono"
                placeholder="Leave blank for open access"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
            </div>

            <button type="submit" className="btn-primary" disabled={!newName.trim()}>
              <Plus size={16} /> Add to Crew
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

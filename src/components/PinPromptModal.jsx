import { useState, useEffect, useRef } from 'react';
import { Lock, X } from 'lucide-react';

export function PinPromptModal({ targetMember, onSuccess, onCancel }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (targetMember) {
      setPin('');
      setError('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [targetMember]);

  if (!targetMember) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (pin === targetMember.pin) {
      onSuccess(targetMember.id);
    } else {
      setError('Incorrect PIN. Please try again.');
      setPin('');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Unlock Profile" onClick={onCancel}>
      <div className="modal-panel" style={{ maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={17} /> Unlock {targetMember.name}
          </h2>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Cancel">
            <X size={16} />
          </button>
        </div>

        <p className="card-subtitle" style={{ marginTop: 0, marginBottom: 14 }}>
          Enter {targetMember.name}&apos;s 4-digit PIN to view and log their expenses.
        </p>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <input
              ref={inputRef}
              type="password"
              inputMode="numeric"
              maxLength={4}
              className="text-input mono"
              style={{ fontSize: 22, textAlign: 'center', letterSpacing: '0.45em' }}
              placeholder="••••"
              value={pin}
              onChange={(e) => {
                setError('');
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              aria-label="4-digit PIN"
            />
          </div>
          <div className="btn-row">
            <button type="submit" className="btn-primary" disabled={pin.length < 4}>
              Unlock
            </button>
            <button type="button" className="btn-secondary" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

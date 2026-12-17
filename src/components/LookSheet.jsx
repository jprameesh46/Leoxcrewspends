import { X, RotateCcw } from 'lucide-react';

export const LOOK_THEMES = [
  {
    id: 'ocean',
    name: 'Ocean Glass',
    preview: 'linear-gradient(135deg, #042536 0%, #0b4f6c 55%, #168aad 100%)',
  },
  {
    id: 'cobalt',
    name: 'Cobalt Glow',
    preview: 'linear-gradient(135deg, #0b1240 0%, #1d36a8 55%, #5b4df7 100%)',
  },
  {
    id: 'evervault',
    name: 'Evervault',
    preview: 'linear-gradient(135deg, #050611 0%, #17123a 55%, #7c4dff 100%)',
  },
  {
    id: 'daylight',
    name: 'Daylight Sky',
    preview: 'linear-gradient(135deg, #dbeafe 0%, #eef2ff 55%, #ffffff 100%)',
  },
];

export const LOOK_ACCENTS = [
  { id: 'cyan', label: 'Cyan', color: '#38bdf8' },
  { id: 'cobalt', label: 'Cobalt', color: '#6366f1' },
  { id: 'violet', label: 'Violet', color: '#8b5cf6' },
  { id: 'emerald', label: 'Mint', color: '#34d399' },
  { id: 'amber', label: 'Gold', color: '#f59e0b' },
];

export function LookSheet({ isOpen, look, onChangeLook, onResetLook, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="Look and Theme Settings" onClick={onClose}>
      <div className="action-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="modal-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="serif-title" style={{ margin: 0, fontSize: 24 }}>
              Look
            </h2>
            <span className="card-subtitle">Theme changes the whole feel. Accent tunes highlights — zero lag.</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Look sheet">
            <X size={16} />
          </button>
        </div>

        <div className="form-field">
          <span className="field-label">Theme</span>
          <div className="look-theme-grid">
            {LOOK_THEMES.map((t) => {
              const active = look.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`look-theme-card ${active ? 'selected' : ''}`}
                  onClick={() => onChangeLook({ theme: t.id })}
                >
                  <span className="look-swatch-preview" style={{ background: t.preview }}>
                    <span className="mini-bar" />
                    <span className="mini-dot" />
                  </span>
                  <span className="look-theme-name">{t.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="form-field">
          <span className="field-label">Accent Color</span>
          <div className="look-accent-row">
            {LOOK_ACCENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`look-accent-pill ${look.accent === a.id ? 'selected' : ''}`}
                onClick={() => onChangeLook({ accent: a.id })}
              >
                <span className="cat-dot" style={{ backgroundColor: a.color, width: 11, height: 11 }} />
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="inline-two" style={{ marginBottom: 16 }}>
          <div>
            <div className="cat-row-top">
              <span className="field-label" style={{ marginBottom: 0 }}>Glass Surface</span>
              <span className="mono card-subtitle">{look.glass}%</span>
            </div>
            <input
              type="range"
              min="25"
              max="95"
              value={look.glass}
              onChange={(e) => onChangeLook({ glass: Number(e.target.value) })}
              className="range-slider"
              aria-label="Glass surface intensity"
            />
          </div>
          <div>
            <div className="cat-row-top">
              <span className="field-label" style={{ marginBottom: 0 }}>Dimming</span>
              <span className="mono card-subtitle">{look.dimming}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="65"
              value={look.dimming}
              onChange={(e) => onChangeLook({ dimming: Number(e.target.value) })}
              className="range-slider"
              aria-label="Background dimming"
            />
          </div>
        </div>

        <div className="btn-row">
          <button type="button" className="btn-secondary" onClick={onResetLook}>
            <RotateCcw size={14} /> Reset
          </button>
          <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

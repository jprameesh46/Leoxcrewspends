import { useState, useRef } from 'react';
import {
  X,
  Cloud,
  Copy,
  Check,
  Download,
  Upload,
  Trash2,
  Unplug,
} from 'lucide-react';
import { buildInviteUrl, sanitizeRoomCode } from '../services/firebase';

function parseFirebaseConfigInput(text) {
  const raw = text.trim();
  if (!raw) throw new Error('Paste your Firebase web config JSON first.');

  try {
    const parsed = JSON.parse(raw);
    if (parsed?.apiKey && parsed?.projectId) return parsed;
  } catch {
    const extract = (key) => {
      const m = raw.match(new RegExp(`${key}\\s*:\\s*["'\`]([^"'\`]+)["'\`]`));
      return m ? m[1] : '';
    };
    const apiKey = extract('apiKey');
    const projectId = extract('projectId');
    if (apiKey && projectId) {
      return {
        apiKey,
        authDomain: extract('authDomain') || `${projectId}.firebaseapp.com`,
        projectId,
        storageBucket: extract('storageBucket'),
        messagingSenderId: extract('messagingSenderId'),
        appId: extract('appId'),
      };
    }
  }
  throw new Error('Could not find apiKey and projectId. Paste the firebaseConfig block from Firebase Console.');
}

export function CloudSyncModal({
  isOpen,
  syncMode,
  syncError,
  roomCode,
  firebaseConfig,
  isEnvConfigured,
  members,
  expenses,
  onClose,
  onConfigureCloud,
  onChangeRoomCode,
  onDisconnectCloud,
  onImportJSON,
  onClearLocal,
}) {
  const [configText, setConfigText] = useState('');
  const [roomInput, setRoomInput] = useState(roomCode || 'crew-main');
  const [uploadLocal, setUploadLocal] = useState(true);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const inviteUrl = buildInviteUrl(roomCode, firebaseConfig);

  const handleConnect = async (e) => {
    e.preventDefault();
    setFormError('');
    try {
      const parsed = parseFirebaseConfigInput(configText);
      setSaving(true);
      await onConfigureCloud(parsed, roomInput, uploadLocal);
      setConfigText('');
    } catch (err) {
      setFormError(err?.message || 'Failed to connect Firebase.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      roomCode,
      members,
      expenses,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spendcrew-backup-${sanitizeRoomCode(roomCode)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await onImportJSON(parsed);
      onClose();
    } catch (err) {
      setFormError(err?.message || 'Could not import JSON backup.');
    }
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Cloud Sync and Data" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Cloud size={19} /> Cloud Sync &amp; Data
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {(syncError || formError) && (
          <div className="error-banner">{formError || syncError}</div>
        )}

        {syncMode === 'cloud' ? (
          <div>
            <div className="info-banner">
              <strong>Live Firebase Sync Active</strong> — Room{' '}
              <span className="mono">{roomCode}</span>. All 6–8 friends using this link sync in real
              time without overwriting each other.
            </div>

            <div className="form-field">
              <label className="field-label" htmlFor="active-room-code">
                Shared Crew Room Code
              </label>
              <div className="invite-box">
                <input
                  id="active-room-code"
                  type="text"
                  className="text-input mono"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => onChangeRoomCode(roomInput)}
                >
                  Switch Room
                </button>
              </div>
            </div>

            <div className="form-field">
              <span className="field-label">Share Invite Link with Friends</span>
              <div className="invite-box">
                <input type="text" className="text-input mono" value={inviteUrl} readOnly />
                <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={handleCopyInvite}>
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            {!isEnvConfigured && (
              <button
                type="button"
                className="btn-danger"
                style={{ width: '100%', marginTop: 6 }}
                onClick={onDisconnectCloud}
              >
                <Unplug size={15} /> Disconnect Cloud Sync
              </button>
            )}
          </div>
        ) : (
          <div>
            <div className="info-banner">
              <strong>Local Storage Mode</strong> — Data is saved on this device only. To let all
              6–8 friends log simultaneously from their phones, paste your free{' '}
              <strong>Firebase Firestore</strong> web config below (or set <span className="mono">VITE_FIREBASE_*</span> env vars on Vercel/Netlify).
            </div>

            <form onSubmit={handleConnect}>
              <div className="form-field">
                <label className="field-label" htmlFor="setup-room-code">
                  Crew Room Code (shared by your friends)
                </label>
                <input
                  id="setup-room-code"
                  type="text"
                  className="text-input mono"
                  placeholder="e.g. my-crew-2026"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="field-label" htmlFor="firebase-config-textarea">
                  Firebase Web Config (from Firebase Console &gt; Project Settings)
                </label>
                <textarea
                  id="firebase-config-textarea"
                  className="code-textarea"
                  placeholder={`{\n  "apiKey": "AIza...",\n  "authDomain": "your-app.firebaseapp.com",\n  "projectId": "your-app",\n  "appId": "1:..."\n}`}
                  value={configText}
                  onChange={(e) => setConfigText(e.target.value)}
                />
              </div>

              {(members.length > 0 || expenses.length > 0) && (
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                    marginBottom: 14,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={uploadLocal}
                    onChange={(e) => setUploadLocal(e.target.checked)}
                  />
                  Upload current {members.length} {members.length === 1 ? 'profile' : 'profiles'} &amp;{' '}
                  {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'} to this room
                </label>
              )}

              <button type="submit" className="btn-primary" disabled={saving || !configText.trim()}>
                <Cloud size={16} />
                {saving ? 'Connecting...' : 'Enable Live Firebase Sync'}
              </button>
            </form>
          </div>
        )}

        <div className="divider" />

        <div className="form-field" style={{ marginBottom: 0 }}>
          <span className="field-label">Backup &amp; Restore</span>
          <div className="btn-row" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleExportBackup}
              disabled={members.length === 0}
            >
              <Download size={14} /> Export JSON
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleFileImport}
            />

            {syncMode === 'local' && members.length > 0 && (
              !confirmClear ? (
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => setConfirmClear(true)}
                  style={{ marginLeft: 'auto' }}
                >
                  <Trash2 size={14} /> Clear All Data
                </button>
              ) : (
                <div className="btn-row" style={{ marginLeft: 'auto' }}>
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => {
                      onClearLocal();
                      setConfirmClear(false);
                      onClose();
                    }}
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

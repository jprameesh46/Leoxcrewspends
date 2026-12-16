import { useState, useRef, useMemo } from 'react';
import { Mic, MicOff, Sparkles, ArrowRight, Store } from 'lucide-react';
import { DEFAULT_CATEGORIES } from '../data/defaults';
import { parseQuickExpenses } from '../utils/smartParser';
import { formatINR, toLocalDateKey, toLocalTimeString } from '../utils/calc';

const EXAMPLES = [
  'tea 20, samosa 15, auto 60',
  'chai 15, puff 20 tab',
  'lunch 140 upi, juice 40 cash',
];

export function SmartQuickBar({ activeMember, onBatchLog }) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const recognitionRef = useRef(null);

  const shops = activeMember?.shops || [];

  const categoryMap = useMemo(() => {
    const map = {};
    DEFAULT_CATEGORIES.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, []);

  const parsedItems = useMemo(() => parseQuickExpenses(text, shops, 'UPI'), [text, shops]);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const toggleVoice = () => {
    setVoiceError('');
    if (!speechSupported) {
      setVoiceError('Voice input is not supported in this browser — type directly instead.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    rec.continuous = false;

    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = (event) => {
      setListening(false);
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setVoiceError('Microphone access was blocked or unavailable.');
      }
    };
    rec.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join(' ');
      setText(transcript);
    };

    recognitionRef.current = rec;
    rec.start();
  };

  const handleLogAll = async (e) => {
    e.preventDefault();
    if (parsedItems.length === 0) return;

    const today = toLocalDateKey(new Date());
    const nowTime = toLocalTimeString(new Date());

    await onBatchLog(
      parsedItems.map((item) => ({
        ...item,
        date: today,
        time: nowTime,
      }))
    );
    setText('');
    setVoiceError('');
  };

  const totalPreview = parsedItems.reduce((sum, i) => sum + i.amount, 0);

  return (
    <section className="card quickbar-card" aria-label="Smart Multi-Item Quick Bar">
      <form onSubmit={handleLogAll}>
        <div className="quickbar-top">
          <div className="quickbar-input-wrap">
            <Sparkles size={16} className="quickbar-icon" aria-hidden="true" />
            <input
              id="smart-quick-input"
              type="text"
              className="quickbar-input"
              placeholder='Quick log: "tea 20, samosa 15, auto 60" or "chai 25 @anna tab"'
              value={text}
              onChange={(e) => {
                setVoiceError('');
                setText(e.target.value);
              }}
              autoComplete="off"
              aria-label="Smart multi-expense input"
            />
          </div>

          <div className="quickbar-actions">
            <button
              id="voice-expense-btn"
              type="button"
              className={`voice-btn ${listening ? 'listening' : ''}`}
              onClick={toggleVoice}
              title={listening ? 'Stop listening' : 'Voice-to-Expense (speak items & prices)'}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            >
              {listening ? <MicOff size={16} /> : <Mic size={16} />}
              <span>{listening ? 'Listening...' : 'Voice'}</span>
            </button>

            <button
              id="smart-log-all-btn"
              type="submit"
              className="btn-primary quickbar-submit"
              disabled={parsedItems.length === 0}
            >
              <span>
                {parsedItems.length > 0
                  ? `Log ${parsedItems.length} (${formatINR(totalPreview)})`
                  : 'Quick Log'}
              </span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {voiceError && (
          <div className="card-subtitle" style={{ color: 'var(--danger)', marginTop: 8 }}>
            {voiceError}
          </div>
        )}

        {parsedItems.length > 0 ? (
          <div className="parsed-preview-row" aria-live="polite">
            {parsedItems.map((item, idx) => {
              const cat = categoryMap[item.category];
              return (
                <span key={`${item.note}-${idx}`} className="parsed-chip">
                  <span
                    className="cat-dot"
                    style={{ backgroundColor: cat?.color || '#64748B' }}
                  />
                  <strong>{item.note}</strong>
                  <span className="mono" style={{ fontWeight: 700 }}>
                    {formatINR(item.amount)}
                  </span>
                  <span className="mode-badge">
                    {item.paymentMode === 'Tab' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Store size={10} /> {item.shopName} Tab
                      </span>
                    ) : (
                      item.paymentMode
                    )}
                  </span>
                </span>
              );
            })}
          </div>
        ) : (
          <div className="quickbar-hints">
            <span>Try:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                className="hint-chip"
                onClick={() => setText(ex)}
              >
                {ex}
              </button>
            ))}
          </div>
        )}
      </form>
    </section>
  );
}

/**
 * Safe arithmetic parser for the expense calculator input.
 * Supports +, -, *, /, parentheses, and decimals (e.g. "25 + 15", "450 / 3", "120*2").
 * Returns a positive finite number rounded to 2 decimals, or null if invalid.
 */
export function evaluateAmountExpression(raw) {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).replace(/[₹,\s]/g, '');
  if (!cleaned) return null;

  // Allow only digits, operators, decimal points, and parentheses
  if (!/^[0-9+\-*/().]+$/.test(cleaned)) return null;

  // Tokenize
  const tokens = [];
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
        if (cleaned[i] === '.') dotCount++;
        if (dotCount > 1) return null;
        numStr += cleaned[i++];
      }
      const val = parseFloat(numStr);
      if (!Number.isFinite(val)) return null;
      tokens.push({ type: 'num', value: val });
    } else if ('+-*/()'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
    } else {
      return null;
    }
  }

  let pos = 0;

  function peek() {
    return tokens[pos];
  }

  function consume() {
    return tokens[pos++];
  }

  function parseExpression() {
    let left = parseTerm();
    if (left === null) return null;
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseFactor();
    if (left === null) return null;
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseFactor();
      if (right === null) return null;
      if (op === '/') {
        if (right === 0) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor() {
    const tok = peek();
    if (!tok) return null;
    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const factor = parseFactor();
      if (factor === null) return null;
      return tok.value === '-' ? -factor : factor;
    }
    if (tok.type === 'op' && tok.value === '(') {
      consume();
      const val = parseExpression();
      if (val === null) return null;
      if (!peek() || peek().type !== 'op' || peek().value !== ')') return null;
      consume();
      return val;
    }
    if (tok.type === 'num') {
      consume();
      return tok.value;
    }
    return null;
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || !Number.isFinite(result) || result <= 0) {
    return null;
  }

  return Math.round(result * 100) / 100;
}

export function formatINR(amount) {
  const num = Number(amount) || 0;
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(num);
}

export function toLocalDateKey(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toLocalTimeString(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

export function formatFriendlyDate(dateKey) {
  const todayKey = toLocalDateKey(new Date());
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yestKey = toLocalDateKey(yest);

  if (dateKey === todayKey) return 'Today';
  if (dateKey === yestKey) return 'Yesterday';

  const [y, m, d] = dateKey.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function isWithinLastDays(dateKey, days) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const entryDate = new Date(y, m - 1, d);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = todayStart.getTime() - entryDate.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays < days;
}

export function isSameMonth(dateKey, referenceDate = new Date()) {
  const [y, m] = dateKey.split('-').map(Number);
  return y === referenceDate.getFullYear() && m === referenceDate.getMonth() + 1;
}

export function getLastNDaysKeys(n = 7) {
  const keys = [];
  const base = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
    keys.push({
      key: toLocalDateKey(d),
      shortDay: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      dayNum: d.getDate(),
    });
  }
  return keys;
}

export function buildCSV(expenses, categoryMap) {
  const headers = ['Date', 'Time', 'Category', 'Note / Place', 'Payment Mode', 'Amount (INR)'];
  const escape = (v) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const rows = expenses.map((e) => [
    e.date,
    e.time || '',
    categoryMap[e.category]?.label || e.category,
    e.note || '',
    e.paymentMode || 'UPI',
    e.amount,
  ]);
  return [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
}

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

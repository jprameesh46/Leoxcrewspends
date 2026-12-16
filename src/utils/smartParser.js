import { evaluateAmountExpression } from './calc';

const CATEGORY_KEYWORDS = [
  {
    id: 'snacks',
    words: [
      'tea', 'chai', 'coffee', 'samosa', 'bajji', 'vada', 'puff', 'biscuit', 'bun',
      'snack', 'snacks', 'juice', 'soda', 'cola', 'coke', 'pepsi', 'bakery', 'cake',
      'ice cream', 'icecream', 'pani puri', 'chaat', 'maggi', 'momo', 'momos', 'stall',
    ],
  },
  {
    id: 'food',
    words: [
      'lunch', 'dinner', 'breakfast', 'meal', 'meals', 'biryani', 'dosa', 'idli',
      'parotta', 'roti', 'thali', 'pizza', 'burger', 'shawarma', 'fried rice',
      'noodles', 'chicken', 'mutton', 'hotel', 'restaurant', 'canteen', 'mess',
      'swiggy', 'zomato', 'food', 'tiffin', 'rice', 'curry',
    ],
  },
  {
    id: 'travel',
    words: [
      'auto', 'cab', 'uber', 'ola', 'rapido', 'bus', 'train', 'metro', 'ticket',
      'petrol', 'diesel', 'fuel', 'bike', 'parking', 'toll', 'ride', 'travel', 'flight',
    ],
  },
  {
    id: 'outing',
    words: [
      'movie', 'cinema', 'popcorn', 'mall', 'bowling', 'turf', 'cricket', 'game',
      'gaming', 'cafe', 'hangout', 'trip', 'beach', 'club', 'party', 'concert', 'outing',
    ],
  },
  {
    id: 'shopping',
    words: [
      'shirt', 'tshirt', 'jeans', 'shoe', 'shoes', 'dress', 'clothes', 'amazon',
      'flipkart', 'myntra', 'cable', 'charger', 'earphone', 'headphone', 'watch',
      'bag', 'perfume', 'gift', 'shop', 'shopping',
    ],
  },
  {
    id: 'daily',
    words: [
      'milk', 'bread', 'egg', 'eggs', 'fruit', 'fruits', 'veg', 'vegetables', 'grocery',
      'groceries', 'water', 'soap', 'shampoo', 'medicine', 'pharmacy', 'medical',
      'laundry', 'haircut', 'salon', 'stationery', 'pen', 'notebook', 'xerox', 'print',
    ],
  },
  {
    id: 'bills',
    words: [
      'recharge', 'wifi', 'broadband', 'rent', 'electricity', 'eb', 'gas', 'cylinder',
      'bill', 'emi', 'gym', 'netflix', 'spotify', 'youtube', 'subscription', 'fees',
    ],
  },
];

export function guessCategory(text) {
  const lower = String(text || '').toLowerCase();
  for (const group of CATEGORY_KEYWORDS) {
    for (const w of group.words) {
      const re = new RegExp(`\\b${w.replace(/\s+/g, '\\s+')}\\b`, 'i');
      if (re.test(lower)) return group.id;
    }
  }
  return 'other';
}

function detectPaymentMode(segment) {
  const lower = segment.toLowerCase();
  if (/\b(tab|khata|credit|later|month\s*end|monthly|account|udhaar|due)\b/i.test(lower)) {
    return 'Tab';
  }
  if (/\b(cash|coins|notes)\b/i.test(lower)) return 'Cash';
  if (/\b(card|debit|credit\s*card)\b/i.test(lower)) return 'Card';
  if (/\b(upi|gpay|phonepe|paytm|qr)\b/i.test(lower)) return 'UPI';
  return null;
}

function stripModeKeywords(text) {
  return text
    .replace(/\b(via|by|in|on|with|paid|spent|for|rs\.?|inr|rupees?)\b/gi, ' ')
    .replace(/\b(upi|gpay|phonepe|paytm|cash|card|tab|khata|credit|later|month\s*end|udhaar)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchShop(text, shops = []) {
  const lower = text.toLowerCase();
  // Explicit @shop syntax first (stop before mode words like tab/khata/upi/cash)
  const atMatch = text.match(/@([a-zA-Z0-9.'-]+(?:\s+(?!tab\b|khata\b|upi\b|cash\b|card\b)[a-zA-Z0-9.'-]+){0,2})/i);
  if (atMatch) {
    const query = atMatch[1].trim().toLowerCase();
    const found = shops.find(
      (s) => s.name.toLowerCase().includes(query) || query.includes(s.name.toLowerCase())
    );
    if (found) return { shop: found, cleaned: text.replace(atMatch[0], ' ').trim() };
  }
  // Fuzzy match any saved shop name words
  for (const s of shops) {
    const nameLower = s.name.toLowerCase();
    if (lower.includes(nameLower)) {
      return { shop: s, cleaned: text };
    }
    const firstWord = nameLower.split(/\s+/)[0];
    if (firstWord.length >= 3 && new RegExp(`\\b${firstWord}\\b`, 'i').test(lower)) {
      return { shop: s, cleaned: text };
    }
  }
  return { shop: null, cleaned: text };
}

/**
 * Parses natural-language / multi-item expense strings such as:
 *   "tea 20, samosa 15, auto 60"
 *   "spent 140 biryani upi and 60 auto cash"
 *   "chai 15, puff 20 @anna tab"
 */
export function parseQuickExpenses(input, shops = [], defaultMode = 'UPI') {
  if (!input || !input.trim()) return [];

  // Split by comma, semicolon, newline, or " and " when followed/preceded by numbers
  const rawSegments = input
    .split(/[,;\n]+|\s+(?:and|&)\s+(?=.*\d)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  // Also allow a trailing global mode / @shop if the user wrote "tea 15, bun 20 @anna tab"
  const globalMode = detectPaymentMode(input);
  const globalShopMatch = matchShop(input, shops);

  const parsed = [];

  for (const seg of rawSegments) {
    // Find a math expression or number inside the segment
    const mathMatch = seg.match(/(?:₹\s*)?(\d+(?:\.\d+)?(?:\s*[+\-*/]\s*\d+(?:\.\d+)?)*)/);
    if (!mathMatch) continue;

    const amount = evaluateAmountExpression(mathMatch[1]);
    if (!amount) continue;

    const segMode = detectPaymentMode(seg) || (rawSegments.length > 1 && globalMode === 'Tab' ? 'Tab' : null) || defaultMode;
    const segShopMatch = matchShop(seg, shops);
    const chosenShop = segShopMatch.shop || (segMode === 'Tab' ? globalShopMatch.shop || shops[0] || null : null);

    let noteRaw = segShopMatch.cleaned.replace(mathMatch[0], ' ');
    noteRaw = stripModeKeywords(noteRaw).replace(/^[-–—:]+|[-–—:]+$/g, '').trim();

    // Capitalize first letter nicely
    const note = noteRaw
      ? noteRaw.charAt(0).toUpperCase() + noteRaw.slice(1)
      : chosenShop && segMode === 'Tab'
      ? `${chosenShop.name} item`
      : 'Quick expense';

    const category = guessCategory(`${note} ${chosenShop?.name || ''}`);

    parsed.push({
      amount,
      note,
      category,
      paymentMode: segMode,
      shopId: segMode === 'Tab' ? chosenShop?.id || '' : '',
      shopName: segMode === 'Tab' ? chosenShop?.name || 'Local Shop' : '',
      place: chosenShop?.name || '',
    });
  }

  return parsed;
}

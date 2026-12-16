export const DEFAULT_CATEGORIES = [
  { id: 'food', label: 'Food & Dining', color: '#f59e0b', icon: 'Utensils' },
  { id: 'snacks', label: 'Tea & Snacks', color: '#8b5cf6', icon: 'Coffee' },
  { id: 'outing', label: 'Outings & Fun', color: '#3b82f6', icon: 'Sparkles' },
  { id: 'travel', label: 'Travel & Fuel', color: '#06b6d4', icon: 'Car' },
  { id: 'shopping', label: 'Shopping', color: '#ec4899', icon: 'ShoppingBag' },
  { id: 'daily', label: 'Daily Needs', color: '#10b981', icon: 'ShoppingCart' },
  { id: 'bills', label: 'Bills & Recharge', color: '#ef4444', icon: 'Receipt' },
  { id: 'other', label: 'Other', color: '#94a3b8', icon: 'MoreHorizontal' },
];

export const PAYMENT_MODES = ['UPI', 'Cash', 'Card', 'Tab'];

export const AVATAR_COLORS = [
  '#7c4dff',
  '#3b82f6',
  '#ec4899',
  '#f59e0b',
  '#06b6d4',
  '#10b981',
  '#a855f7',
  '#64748b',
];

export const DEFAULT_WALLETS = {
  upiStarting: 0,
  cashStarting: 0,
};

export function createEmptyStore() {
  return {
    members: [],
    expenses: [],
  };
}

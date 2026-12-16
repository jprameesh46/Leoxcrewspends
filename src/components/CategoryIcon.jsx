import {
  Utensils,
  Coffee,
  Sparkles,
  Car,
  ShoppingBag,
  ShoppingCart,
  Receipt,
  MoreHorizontal,
} from 'lucide-react';

const ICON_MAP = {
  Utensils,
  Coffee,
  Sparkles,
  Car,
  ShoppingBag,
  ShoppingCart,
  Receipt,
  MoreHorizontal,
};

export function CategoryIcon({ name, size = 14 }) {
  const Icon = ICON_MAP[name] || MoreHorizontal;
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
}

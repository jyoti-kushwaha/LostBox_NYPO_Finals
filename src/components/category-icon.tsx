import {
  Backpack,
  BookOpen,
  CircleDashed,
  Calculator,
  Dumbbell,
  Glasses,
  IdCard,
  KeyRound,
  Milk,
  Shirt,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  bottles: Milk,
  "id-cards": IdCard,
  electronics: Calculator,
  keys: KeyRound,
  stationery: BookOpen,
  clothing: Shirt,
  bags: Backpack,
  accessories: Glasses,
  sports: Dumbbell,
  other: CircleDashed,
};

export function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const Icon = ICONS[category] ?? CircleDashed;
  return <Icon className={className} aria-hidden />;
}

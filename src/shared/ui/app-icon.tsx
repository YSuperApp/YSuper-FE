import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Bell from 'lucide-react-native/icons/bell';
import Bike from 'lucide-react-native/icons/bike';
import Car from 'lucide-react-native/icons/car';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Gamepad2 from 'lucide-react-native/icons/gamepad-2';
import Gift from 'lucide-react-native/icons/gift';
import House from 'lucide-react-native/icons/house';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import LogOut from 'lucide-react-native/icons/log-out';
import Package from 'lucide-react-native/icons/package';
import ReceiptText from 'lucide-react-native/icons/receipt-text';
import Rocket from 'lucide-react-native/icons/rocket';
import ScanLine from 'lucide-react-native/icons/scan-line';
import Search from 'lucide-react-native/icons/search';
import Settings from 'lucide-react-native/icons/settings';
import ShoppingBag from 'lucide-react-native/icons/shopping-bag';
import ShoppingCart from 'lucide-react-native/icons/shopping-cart';
import Star from 'lucide-react-native/icons/star';
import TicketPercent from 'lucide-react-native/icons/ticket-percent';
import UserRound from 'lucide-react-native/icons/user-round';
import Utensils from 'lucide-react-native/icons/utensils';
import WalletMinimal from 'lucide-react-native/icons/wallet-minimal';
import X from 'lucide-react-native/icons/x';
import { Platform } from 'react-native';
import Heart from 'lucide-react-native/icons/heart';
import Crown from 'lucide-react-native/icons/crown';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import CreditCard from 'lucide-react-native/icons/credit-card';
import Headset from 'lucide-react-native/icons/headset';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Plus from 'lucide-react-native/icons/plus';

const icons = {
  heart: Heart, crown: Crown, shield: ShieldCheck, creditCard: CreditCard,
  headset: Headset, chevronRight: ChevronRight, plus: Plus,
  home: House,
  grid: LayoutGrid,
  wallet: WalletMinimal,
  bag: ShoppingBag,
  gift: Gift,
  bell: Bell,
  settings: Settings,
  logout: LogOut,
  search: Search,
  scan: ScanLine,
  arrow: ArrowRight,
  chevron: ChevronDown,
  close: X,
  car: Car,
  scooter: Bike,
  cart: ShoppingCart,
  food: Utensils,
  receipt: ReceiptText,
  ticket: TicketPercent,
  game: Gamepad2,
  box: Package,
  user: UserRound,
  rocket: Rocket,
  star: Star,
} as const;

export type IconName = keyof typeof icons;

export function AppIcon({ name, size = 24, color = '#11163F', filled = false, strokeWidth = 1.8 }: { name: IconName; size?: number; color?: string; filled?: boolean; strokeWidth?: number }) {
  const Icon = icons[name];
  // Native accessibility props are forwarded unchanged to SVG DOM elements on web.
  return <Icon size={size} color={color} strokeWidth={strokeWidth} fill={filled && name !== 'home' ? color : 'none'} accessible={Platform.OS === 'web' ? undefined : false} aria-hidden={Platform.OS === 'web' ? true : undefined} />;
}

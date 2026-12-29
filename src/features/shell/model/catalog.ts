import type { IconName } from '../../../shared/ui/app-icon';

export type Service = { id: string; title: string; icon: IconName; gradient: readonly [string, string]; keywords: string; description: string };
export const services: Service[] = [
  { id: 'ride', title: 'Đặt xe', icon: 'car', gradient: ['#12CBFF', '#0860FF'], keywords: 'taxi YMo di chuyển', description: 'Di chuyển thuận tiện cùng các dịch vụ đặt xe trong hệ sinh thái YSuper.' },
  { id: 'delivery', title: 'Giao hàng', icon: 'scooter', gradient: ['#FFDC64', '#FFA000'], keywords: 'giao nhận vận chuyển bưu kiện', description: 'Gửi những món đồ quan trọng và kết nối với dịch vụ giao nhận.' },
  { id: 'shopping', title: 'Mua sắm', icon: 'cart', gradient: ['#FF8DA9', '#FF386C'], keywords: 'cửa hàng sản phẩm voucher', description: 'Khám phá các sản phẩm yêu thích và những ưu đãi mua sắm dành cho bạn.' },
  { id: 'food', title: 'Đồ ăn', icon: 'food', gradient: ['#FFAD64', '#FF6542'], keywords: 'ăn uống nhà hàng món ngon', description: 'Khám phá món ngon và các ưu đãi ăn uống trong ngày.' },
  { id: 'payments', title: 'Thanh toán', icon: 'receipt', gradient: ['#80CDFF', '#3482FF'], keywords: 'ví hóa đơn tiện ích', description: 'Các tiện ích thanh toán sẽ được kết nối trong ví YSuper của bạn.' },
  { id: 'offers', title: 'Ưu đãi', icon: 'ticket', gradient: ['#CA8DFF', '#8B52FF'], keywords: 'khuyến mãi giảm giá voucher', description: 'Khám phá các chương trình ưu đãi và lưu lại những lựa chọn bạn yêu thích.' },
  { id: 'entertainment', title: 'Giải trí', icon: 'game', gradient: ['#A78DFF', '#6B54FF'], keywords: 'trò chơi game thư giãn', description: 'Không gian giải trí và những trải nghiệm thú vị đang chờ bạn khám phá.' },
  { id: 'more', title: 'Xem thêm', icon: 'grid', gradient: ['#FFFFFF', '#F1F2FF'], keywords: 'tất cả dịch vụ', description: 'Tất cả tiện ích YSuper trong một không gian.' },
];

export type NavigationId = 'home' | 'services' | 'wallet' | 'orders' | 'offers' | 'notifications' | 'settings' | 'account';
export const navigation: { id: NavigationId; title: string; icon: IconName }[] = [
  { id: 'home', title: 'Trang chủ', icon: 'home' }, { id: 'services', title: 'Dịch vụ', icon: 'grid' },
  { id: 'wallet', title: 'Ví của tôi', icon: 'wallet' }, { id: 'orders', title: 'Đơn hàng', icon: 'bag' },
  { id: 'offers', title: 'Ưu đãi', icon: 'ticket' }, { id: 'notifications', title: 'Thông báo', icon: 'bell' },
  { id: 'settings', title: 'Cài đặt', icon: 'settings' },
];

export type Promotion = { id: string; title: string; eyebrow: string; highlight: string; icon: IconName; gradient: readonly [string, string, string]; art: 'car' | 'gifts'; code: string; description: string };
export const promotions: Promotion[] = [
  { id: 'ride-offer', title: 'Giảm đến 50% Đặt xe YMo', eyebrow: 'Giảm đến', highlight: '50%', icon: 'car', gradient: ['#0756FF', '#2188FF', '#76D9FF'], art: 'car', code: 'YSUPER50', description: 'Ưu đãi giới thiệu cho dịch vụ đặt xe YMo. Điều kiện áp dụng sẽ được hiển thị khi dịch vụ được kết nối.' },
  { id: 'shopping-offer', title: 'Voucher mua sắm -100K', eyebrow: 'Voucher mua sắm', highlight: '-100K', icon: 'bag', gradient: ['#ED3A92', '#FF748B', '#FFD273'], art: 'gifts', code: 'YSUPER100', description: 'Khám phá voucher mua sắm trong hệ sinh thái YSuper. Kiểm tra điều kiện áp dụng khi dịch vụ được kết nối.' },
  { id: 'food-offer', title: 'Ưu đãi ăn ngon mỗi ngày', eyebrow: 'Ưu đãi ăn ngon', highlight: 'Mỗi ngày', icon: 'food', gradient: ['#FF7949', '#FFAD68', '#FFE29A'], art: 'gifts', code: 'YSUPERFOOD', description: 'Những lựa chọn ăn uống và ưu đãi mới sẽ được cập nhật tại đây.' },
];

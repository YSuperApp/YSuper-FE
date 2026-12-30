import type { IconName } from '../../../shared/ui/app-icon';

export const profileMenu: { id: string; title: string; icon: IconName; description: string }[] = [
  { id: 'security', title: 'Bảo mật tài khoản', icon: 'shield', description: 'Sử dụng chức năng khôi phục mật khẩu của Identity Server. Quản lý thiết bị sẽ có ở phiên bản sau.' },
  { id: 'payment', title: 'Phương thức thanh toán', icon: 'creditCard', description: 'Chưa khả dụng. Dịch vụ thanh toán chưa được kết nối.' },
  { id: 'support', title: 'Trung tâm hỗ trợ', icon: 'headset', description: 'Kênh hỗ trợ trực tiếp sẽ có khi dịch vụ được kết nối.' },
  { id: 'about', title: 'Về YSuper', icon: 'rocket', description: 'YSuper — Một ứng dụng, vạn tiện ích.' },
];
export const profileShortcuts: { id: string; title: string; icon: IconName; color: string; description: string }[] = [
  { id: 'orders', title: 'Đơn hàng', icon: 'box', color: '#252849', description: 'Chưa khả dụng. Dịch vụ đơn hàng chưa được kết nối.' },
  { id: 'rides', title: 'Chuyến đi', icon: 'car', color: '#252849', description: 'Chưa khả dụng. Dịch vụ chuyến đi chưa được kết nối.' },
  { id: 'favorites', title: 'Yêu thích', icon: 'heart', color: '#FF386F', description: 'Chưa khả dụng. Dịch vụ yêu thích chưa được kết nối.' },
  { id: 'vouchers', title: 'Ưu đãi của tôi', icon: 'ticket', color: '#FF386F', description: 'Chưa khả dụng. Dịch vụ ưu đãi chưa được kết nối.' },
];

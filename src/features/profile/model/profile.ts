import type { IconName } from '../../../shared/ui/app-icon';

// Presentation data until the account API is connected.
export const profile = { name: 'Minh Quân', membership: 'Thành viên Vàng', points: '12.580', balance: '1.250.000đ' };
export const profileMenu: { id: string; title: string; icon: IconName; description: string }[] = [
  { id: 'personal', title: 'Thông tin tài khoản', icon: 'user', description: 'Tên hiển thị: Minh Quân. Thông tin liên hệ sẽ hiển thị khi tài khoản được kết nối.' },
  { id: 'security', title: 'Liên kết & Bảo mật', icon: 'shield', description: 'Quản lý tài khoản liên kết, mật khẩu và thiết bị đăng nhập sau khi kết nối tài khoản YSuper.' },
  { id: 'payment', title: 'Phương thức thanh toán', icon: 'creditCard', description: 'Chưa có phương thức thanh toán được liên kết. Tính năng quản lý thẻ và tài khoản ngân hàng đang được phát triển.' },
  { id: 'support', title: 'Trung tâm hỗ trợ', icon: 'headset', description: 'Bạn cần hỗ trợ về chuyến đi, đơn hàng hay tài khoản? Kênh hỗ trợ trực tiếp sẽ có khi dịch vụ được kết nối.' },
  { id: 'feedback', title: 'Góp ý & Đánh giá', icon: 'star', description: 'Cảm ơn bạn đồng hành cùng YSuper. Tính năng gửi góp ý và đánh giá đang được phát triển.' },
  { id: 'about', title: 'Về YSuper', icon: 'rocket', description: 'YSuper — Một ứng dụng, vạn tiện ích. Phiên bản 1.0.0.' },
];
export const profileShortcuts: { id: string; title: string; icon: IconName; color: string; description: string }[] = [
  { id: 'orders', title: 'Đơn hàng', icon: 'box', color: '#252849', description: 'Đơn hàng của bạn sẽ hiển thị tại đây khi kết nối tài khoản.' },
  { id: 'rides', title: 'Chuyến đi', icon: 'car', color: '#252849', description: 'Lịch sử chuyến đi sẽ hiển thị tại đây khi kết nối tài khoản.' },
  { id: 'favorites', title: 'Yêu thích', icon: 'heart', color: '#FF386F', description: 'Các địa điểm, cửa hàng và dịch vụ yêu thích sẽ được lưu tại đây.' },
  { id: 'vouchers', title: 'Ưu đãi của tôi', icon: 'ticket', color: '#FF386F', description: 'Các mã ưu đãi đã nhận sẽ hiển thị tại đây khi kết nối tài khoản.' },
];

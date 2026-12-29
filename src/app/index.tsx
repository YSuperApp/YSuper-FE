import type { Metadata } from 'expo-router/server';
import HomeScreen from '../features/home/home-screen';

export function generateMetadata(): Metadata {
  return { title: 'YSuper – Một ứng dụng, vạn tiện ích', description: 'Kết nối cuộc sống cùng YSuper. Khám phá dịch vụ đặt xe, giao hàng, mua sắm, đồ ăn và những ưu đãi mỗi ngày.' };
}

export default HomeScreen;

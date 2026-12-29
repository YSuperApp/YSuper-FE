import type { Metadata } from 'expo-router/server';
import ProfileScreen from '../features/profile/profile-screen';

export function generateMetadata(): Metadata { return { title: 'Hồ sơ | YSuper', description: 'Tài khoản, điểm thưởng và tiện ích của bạn trên YSuper.' }; }

export default ProfileScreen;

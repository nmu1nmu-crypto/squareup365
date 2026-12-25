import { Platform } from 'react-native';

const DEVICE = Platform.OS !== 'ios' ? 'mobile' : Platform.isPad ? 'iPad' : 'iPhone';
export const TOUR_TITLE = `How to use the ${DEVICE} app`;

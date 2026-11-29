import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { OrderStatus, ProductCategory } from '../types/shop';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const productCategories: { value: ProductCategory; label: string; icon: IconName }[] = [
  { value: 'WALK', label: '산책', icon: 'footsteps-outline' },
  { value: 'FOOD', label: '사료', icon: 'nutrition-outline' },
  { value: 'SNACK', label: '간식', icon: 'fast-food-outline' },
  { value: 'TOY', label: '장난감', icon: 'baseball-outline' },
  { value: 'HYGIENE', label: '위생', icon: 'sparkles-outline' },
  { value: 'BATH', label: '목욕', icon: 'water-outline' },
  { value: 'GROOMING', label: '미용', icon: 'cut-outline' },
  { value: 'HEALTH', label: '건강관리', icon: 'medical-outline' },
  { value: 'CLOTHING', label: '의류', icon: 'shirt-outline' },
  { value: 'ETC', label: '기타', icon: 'ellipsis-horizontal-circle-outline' },
];

export function categoryIcon(category: ProductCategory): IconName {
  return productCategories.find((c) => c.value === category)?.icon ?? 'ellipsis-horizontal-circle-outline';
}

export function categoryLabel(category: ProductCategory) {
  return productCategories.find((c) => c.value === category)?.label ?? '기타';
}

export function formatWon(amount: number) {
  return `${amount.toLocaleString('ko-KR')}원`;
}

export const orderStatusLabel: Record<OrderStatus, string> = {
  PENDING_PAYMENT: '결제 대기',
  PAID: '배송 준비중',
  SHIPPING: '배송중',
  DELIVERED: '배송 완료',
  CANCELLED: '주문 취소',
};

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

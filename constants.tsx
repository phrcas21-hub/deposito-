
import { OrderStatus } from './types';

export const STATUS_COLORS: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  [OrderStatus.OPEN]: 'bg-blue-100 text-blue-700 border-blue-200',
  [OrderStatus.PREPARING]: 'bg-amber-100 text-amber-700 border-amber-200',
  [OrderStatus.DELIVERED]: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  [OrderStatus.CANCELLED]: 'bg-rose-100 text-rose-700 border-rose-200',
};

export const INITIAL_COMPANY_SETTINGS = {
  name: 'MASTER DISTRIBUIDORA LTDA',
  phone: '(11) 98765-4321',
  address: 'Rua das Palmeiras, 123 - Centro, São Paulo - SP',
  document: '12.345.678/0001-99',
  cashierPassword: ''
};


export enum OrderStatus {
  PENDING = 'Pendente',
  OPEN = 'Aberto',
  PREPARING = 'Em Separação',
  DELIVERED = 'Entregue',
  CANCELLED = 'Cancelado'
}

export enum PaymentMethod {
  PIX = 'PIX',
  CREDIT = 'Crédito',
  DEBIT = 'Débito',
  CASH = 'Dinheiro'
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  document?: string; // CPF or CNPJ
}

export interface StockMovement {
  id: string;
  type: 'IN' | 'OUT';
  quantity: number;
  reason: string;
  date: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  unit: string;
  stock: number;
  movements?: StockMovement[];
}

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
  total: number;
}

export interface Order {
  id: string;
  orderNumber: number;
  customerId: string;
  items: OrderItem[];
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  subtotal: number;
  discount: number;
  total: number;
  notes?: string;
  createdAt: string;
  isClosed?: boolean;
}

export interface DailyClosing {
  id: string;
  date: string;
  totalRevenue: number;
  ordersCount: number;
  revenueByMethod: Record<string, number>;
  closedAt: string;
}

export interface CompanySettings {
  name: string;
  phone: string;
  address: string;
  document: string;
  cashierPassword?: string;
}

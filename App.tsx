
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Package, 
  ShoppingCart, 
  Plus, 
  Search, 
  Settings, 
  ArrowLeft, 
  Trash2, 
  Printer, 
  Share2, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Save,
  AlertTriangle,
  CheckCircle,
  FileText,
  TrendingDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Banknote,
  QrCode,
  Wallet,
  Download,
  FileDown,
  History,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  User,
  Calendar,
  ExternalLink,
  Edit3,
  Minus,
  PieChart,
  DollarSign,
  BarChart3,
  Award,
  TrendingUp as TrendingUpIcon,
  Receipt
} from 'lucide-react';
import { 
  Customer, 
  Product, 
  Order, 
  OrderStatus, 
  OrderItem, 
  CompanySettings,
  PaymentMethod,
  StockMovement
} from './types';
import { 
  STATUS_COLORS, 
  INITIAL_COMPANY_SETTINGS 
} from './constants';
import { geminiService } from './geminiService';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

// --- Local Storage Helpers ---
const STORAGE_KEYS = {
  CUSTOMERS: 'dist_customers_v2',
  PRODUCTS: 'dist_products_v2',
  ORDERS: 'dist_orders_v2',
  SETTINGS: 'dist_settings_v2'
};

const load = <T,>(key: string, defaultValue: T): T => {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : defaultValue;
  } catch (e) {
    return defaultValue;
  }
};

const save = <T,>(key: string, data: T) => {
  localStorage.setItem(key, JSON.stringify(data));
};

// --- Reusable Components ---

const Badge: React.FC<{ status: OrderStatus }> = ({ status }) => (
  <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${STATUS_COLORS[status]}`}>
    {status}
  </span>
);

const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200 no-print">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <h3 className="font-bold text-slate-800">{title}</h3>
          <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full transition-colors"><X size={20} /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
};

const Toast: React.FC<{ message: string; onClose: () => void }> = ({ message, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] animate-in slide-in-from-top-4 duration-300 no-print toast-container">
      <div className="bg-emerald-600 text-white px-6 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-emerald-500/20">
        <CheckCircle size={20} className="text-emerald-100" />
        <span className="font-bold tracking-wide">{message}</span>
        <button onClick={onClose} className="ml-2 hover:opacity-70 transition-opacity">
          <X size={16} />
        </button>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const receiptRef = useRef<HTMLDivElement>(null);
  
  // Navigation
  const [view, setView] = useState<'dashboard' | 'customers' | 'products' | 'orders' | 'create-order' | 'order-detail' | 'settings' | 'inventory' | 'product-detail' | 'customer-detail' | 'finance'>('dashboard');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  
  // States
  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [editingOrderItems, setEditingOrderItems] = useState<OrderItem[]>([]);
  const [editingOrderDiscount, setEditingOrderDiscount] = useState(0);
  const [editingOrderNotes, setEditingOrderNotes] = useState('');
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);
  const [editingCustomerData, setEditingCustomerData] = useState<Partial<Customer>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  
  // Core Data
  const [customers, setCustomers] = useState<Customer[]>(() => load(STORAGE_KEYS.CUSTOMERS, []));
  const [products, setProducts] = useState<Product[]>(() => load(STORAGE_KEYS.PRODUCTS, []));
  const [orders, setOrders] = useState<Order[]>(() => load(STORAGE_KEYS.ORDERS, []));
  const [settings, setSettings] = useState<CompanySettings>(() => load(STORAGE_KEYS.SETTINGS, INITIAL_COMPANY_SETTINGS));
  const [tempSettings, setTempSettings] = useState<CompanySettings>(settings);
  
  // Modals
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [tempCustomer, setTempCustomer] = useState<Partial<Customer>>({});
  const [tempProduct, setTempProduct] = useState<Partial<Product>>({});
  const [adjustmentQty, setAdjustmentQty] = useState<number>(0);
  const [adjustmentReason, setAdjustmentReason] = useState<string>('');

  useEffect(() => save(STORAGE_KEYS.CUSTOMERS, customers), [customers]);
  useEffect(() => save(STORAGE_KEYS.PRODUCTS, products), [products]);
  useEffect(() => save(STORAGE_KEYS.ORDERS, orders), [orders]);
  useEffect(() => save(STORAGE_KEYS.SETTINGS, settings), [settings]);

  // Create Order States
  const [newOrderCustomer, setNewOrderCustomer] = useState<string>('');
  const [newOrderItems, setNewOrderItems] = useState<OrderItem[]>([]);
  const [newOrderNotes, setNewOrderNotes] = useState('');
  const [newOrderDiscount, setNewOrderDiscount] = useState(0);
  const [newOrderPayment, setNewOrderPayment] = useState<PaymentMethod | null>(null);

  // Filtered Lists
  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const customer = customers.find(c => c.id === o.customerId);
      const search = searchTerm.toLowerCase();
      return (
        o.orderNumber.toString().includes(search) ||
        customer?.name.toLowerCase().includes(search) ||
        o.status.toLowerCase().includes(search)
      );
    });
  }, [orders, customers, searchTerm]);

  // --- Financial Intelligence Engine ---
  const financeData = useMemo(() => {
    const activeOrders = orders.filter(o => o.status !== OrderStatus.CANCELLED);
    const totalRevenue = activeOrders.reduce((acc, o) => acc + o.total, 0);
    const ticketMedio = activeOrders.length > 0 ? totalRevenue / activeOrders.length : 0;

    const revenueByMethod = {
      [PaymentMethod.PIX]: 0,
      [PaymentMethod.CREDIT]: 0,
      [PaymentMethod.DEBIT]: 0,
      [PaymentMethod.CASH]: 0
    };

    const productStats: Record<string, { id: string, name: string, quantity: number, revenue: number }> = {};

    activeOrders.forEach(o => {
      revenueByMethod[o.paymentMethod] += o.total;
      o.items.forEach(item => {
        if (!productStats[item.productId]) {
          productStats[item.productId] = { id: item.productId, name: item.name, quantity: 0, revenue: 0 };
        }
        productStats[item.productId].quantity += item.quantity;
        productStats[item.productId].revenue += item.total;
      });
    });

    const statsArray = Object.values(productStats);
    const mostSold = [...statsArray].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
    const mostProfitable = [...statsArray].sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    return {
      totalRevenue,
      ticketMedio,
      activeOrdersCount: activeOrders.length,
      revenueByMethod,
      mostSold,
      mostProfitable
    };
  }, [orders]);

  // Actions
  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempCustomer.name || !tempCustomer.phone) return;
    const newCustomer: Customer = {
      id: Math.random().toString(36).substr(2, 9),
      name: tempCustomer.name,
      phone: tempCustomer.phone,
      address: tempCustomer.address || 'Não informado',
      document: tempCustomer.document || ''
    };
    setCustomers([...customers, newCustomer]);
    setTempCustomer({});
    setIsCustomerModalOpen(false);
    setToastMessage('Cliente cadastrado!');
  };

  const handleStartEditCustomer = (customer: Customer) => {
    setEditingCustomerData({ ...customer });
    setIsEditingCustomer(true);
  };

  const handleSaveCustomerEdits = () => {
    if (!editingCustomerData.name || !editingCustomerData.phone) {
      alert("Nome e telefone são obrigatórios.");
      return;
    }
    setCustomers(prev => prev.map(c => c.id === selectedCustomerId ? { ...c, ...editingCustomerData } as Customer : c));
    setIsEditingCustomer(false);
    setToastMessage("Dados do cliente atualizados!");
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempProduct.name || !tempProduct.price) return;
    const newProduct: Product = {
      id: Math.random().toString(36).substr(2, 9),
      sku: tempProduct.sku || `PROD-${Math.floor(Math.random() * 10000)}`,
      name: tempProduct.name,
      category: tempProduct.category || 'Geral',
      price: Number(tempProduct.price),
      unit: tempProduct.unit || 'un',
      stock: Number(tempProduct.stock || 0),
      movements: [{
        id: Math.random().toString(36).substr(2, 9),
        type: 'IN',
        quantity: Number(tempProduct.stock || 0),
        reason: 'Saldo Inicial',
        date: new Date().toISOString()
      }]
    };
    setProducts([...products, newProduct]);
    setTempProduct({});
    setIsProductModalOpen(false);
    setToastMessage('Produto adicionado!');
  };

  const handleStockAdjustment = (type: 'IN' | 'OUT') => {
    if (!selectedProductId || adjustmentQty <= 0) return;
    
    setProducts(prev => prev.map(p => {
      if (p.id === selectedProductId) {
        const newStock = type === 'IN' ? p.stock + adjustmentQty : p.stock - adjustmentQty;
        const movement: StockMovement = {
          id: Math.random().toString(36).substr(2, 9),
          type,
          quantity: adjustmentQty,
          reason: adjustmentReason || (type === 'IN' ? 'Entrada Manual' : 'Saída Manual'),
          date: new Date().toISOString()
        };
        return {
          ...p,
          stock: newStock,
          movements: [movement, ...(p.movements || [])]
        };
      }
      return p;
    }));
    
    setAdjustmentQty(0);
    setAdjustmentReason('');
    setToastMessage(`Estoque atualizado com sucesso!`);
  };

  const handleAddProductToOrder = (product: Product, isEditing: boolean = false) => {
    const setter = isEditing ? setEditingOrderItems : setNewOrderItems;
    setter(prev => {
      const existing = prev.find(i => i.productId === product.id);
      if (existing) {
        return prev.map(i => i.productId === product.id 
          ? { ...i, quantity: i.quantity + 1, total: (i.quantity + 1) * i.price } 
          : i);
      }
      return [...prev, {
        productId: product.id,
        name: product.name,
        quantity: 1,
        price: product.price,
        total: product.price
      }];
    });
  };

  const handleUpdateOrderItemQty = (productId: string, qty: number, isEditing: boolean = false) => {
    const setter = isEditing ? setEditingOrderItems : setNewOrderItems;
    if (qty <= 0) {
      setter(prev => prev.filter(i => i.productId !== productId));
      return;
    }
    setter(prev => prev.map(i => i.productId === productId 
      ? { ...i, quantity: qty, total: qty * i.price } 
      : i));
  };

  const handleSaveOrder = () => {
    if (!newOrderCustomer || newOrderItems.length === 0 || !newOrderPayment) {
      alert('Preencha cliente, itens e pagamento.');
      return;
    }
    const subtotal = newOrderItems.reduce((acc, i) => acc + i.total, 0);
    const total = subtotal - newOrderDiscount;
    const newOrder: Order = {
      id: Math.random().toString(36).substr(2, 9),
      orderNumber: orders.length + 1001,
      customerId: newOrderCustomer,
      items: newOrderItems,
      status: OrderStatus.PENDING,
      paymentMethod: newOrderPayment,
      subtotal,
      discount: newOrderDiscount,
      total,
      notes: newOrderNotes,
      createdAt: new Date().toISOString()
    };
    
    setProducts(prevProducts => prevProducts.map(p => {
      const soldItem = newOrderItems.find(i => i.productId === p.id);
      if (soldItem) {
        const movement: StockMovement = {
          id: Math.random().toString(36).substr(2, 9),
          type: 'OUT',
          quantity: soldItem.quantity,
          reason: `Venda - Pedido #${newOrder.orderNumber}`,
          date: new Date().toISOString()
        };
        return {
          ...p,
          stock: p.stock - soldItem.quantity,
          movements: [movement, ...(p.movements || [])]
        };
      }
      return p;
    }));

    setOrders([newOrder, ...orders]);
    setNewOrderItems([]);
    setNewOrderCustomer('');
    setNewOrderDiscount(0);
    setNewOrderNotes('');
    setNewOrderPayment(null);
    setView('orders');
    setToastMessage('Pedido registrado!');
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status } : o));
    setToastMessage(`Status atualizado: ${status}`);
  };

  const handleEditOrder = (order: Order) => {
    setEditingOrderItems([...order.items]);
    setEditingOrderDiscount(order.discount);
    setEditingOrderNotes(order.notes || '');
    setIsEditingOrder(true);
  };

  const handleSaveOrderEdits = () => {
    if (editingOrderItems.length === 0) {
      alert('O pedido deve conter pelo menos um item.');
      return;
    }
    
    const subtotal = editingOrderItems.reduce((acc, i) => acc + i.total, 0);
    if (editingOrderDiscount > subtotal) {
      alert('O desconto não pode ser maior que o subtotal.');
      return;
    }

    const oldOrder = orders.find(o => o.id === selectedOrderId);
    if (!oldOrder) return;

    setProducts(prevProducts => prevProducts.map(p => {
      const oldQty = oldOrder.items.find(i => i.productId === p.id)?.quantity || 0;
      const newQty = editingOrderItems.find(i => i.productId === p.id)?.quantity || 0;
      
      if (oldQty === newQty) return p;

      const diff = newQty - oldQty;
      const type = diff > 0 ? 'OUT' : 'IN';
      const absDiff = Math.abs(diff);

      const movement: StockMovement = {
        id: Math.random().toString(36).substr(2, 9),
        type,
        quantity: absDiff,
        reason: `Edição - Pedido #${oldOrder.orderNumber}`,
        date: new Date().toISOString()
      };

      return {
        ...p,
        stock: p.stock - diff,
        movements: [movement, ...(p.movements || [])]
      };
    }));

    setOrders(prev => prev.map(o => o.id === selectedOrderId ? {
      ...o,
      items: editingOrderItems,
      discount: editingOrderDiscount,
      subtotal,
      total: subtotal - editingOrderDiscount,
      notes: editingOrderNotes
    } : o));

    setIsEditingOrder(false);
    setToastMessage('Pedido atualizado com sucesso!');
  };

  const handleShareWhatsApp = async (order: Order) => {
    const customer = customers.find(c => c.id === order.customerId);
    if (!customer) return;
    
    setToastMessage("Gerando resumo profissional...");
    try {
      const summary = await geminiService.generateOrderWhatsAppSummary(order, customer);
      const encoded = encodeURIComponent(summary);
      let cleanPhone = customer.phone.replace(/\D/g, '');
      if (cleanPhone.length === 11 || cleanPhone.length === 10) cleanPhone = '55' + cleanPhone;
      window.open(`https://wa.me/${cleanPhone}?text=${encoded}`, '_blank');
    } catch (error) {
      setToastMessage("Erro ao gerar resumo.");
    }
  };

  const handleDownloadPDF = async (order: Order) => {
    if (!receiptRef.current) return;
    setToastMessage("Gerando PDF profissional...");
    try {
      const canvas = await html2canvas(receiptRef.current, { scale: 2, useCORS: true, logging: false, backgroundColor: "#ffffff" });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Pedido_${order.orderNumber}.pdf`);
      setToastMessage("PDF baixado com sucesso!");
    } catch (error) {
      setToastMessage("Erro ao gerar o arquivo PDF.");
    }
  };

  const handlePrintDirect = () => {
    window.print();
  };

  const handleSaveSettings = () => {
    setSettings(tempSettings);
    setToastMessage('Configurações da empresa salvas!');
  };

  const selectedOrder = orders.find(o => o.id === selectedOrderId);
  const selectedOrderCustomer = customers.find(c => c.id === selectedOrder?.customerId);
  const selectedProduct = products.find(p => p.id === selectedProductId);
  const currentCustomer = customers.find(c => c.id === selectedCustomerId);

  const lastOrdersOfCustomer = useMemo(() => {
    if (!selectedCustomerId) return [];
    return orders
      .filter(o => o.customerId === selectedCustomerId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }, [orders, selectedCustomerId]);

  const dashboardStats = useMemo(() => {
    const today = new Date().toLocaleDateString();
    const activeOrders = orders.filter(o => o.status !== OrderStatus.CANCELLED);
    const todayOrders = activeOrders.filter(o => new Date(o.createdAt).toLocaleDateString() === today);
    const lowStockCount = products.filter(p => p.stock <= 10).length;

    return {
      totalRevenue: financeData.totalRevenue,
      ordersToday: todayOrders.length,
      customerCount: customers.length,
      lowStockCount
    };
  }, [orders, customers, products, financeData]);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}

      <aside className="no-print w-full md:w-64 bg-slate-900 text-white flex-shrink-0 flex flex-col h-screen sticky top-0">
        <div className="p-6 border-b border-slate-800">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShoppingCart className="text-emerald-400" />
            DistribuMaster
          </h1>
        </div>
        <nav className="p-4 space-y-2 flex-1 overflow-y-auto">
          <button onClick={() => {setView('dashboard'); setSelectedOrderId(null); setSelectedProductId(null); setSelectedCustomerId(null); setIsEditingOrder(false); setIsEditingCustomer(false);}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg ${view === 'dashboard' ? 'bg-emerald-600' : 'text-slate-400 hover:bg-slate-800'}`}>
            <LayoutDashboard size={20} /> Painel
          </button>
          <button onClick={() => {setView('finance'); setSelectedOrderId(null); setSelectedProductId(null); setSelectedCustomerId(null); setIsEditingOrder(false); setIsEditingCustomer(false);}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg ${view === 'finance' ? 'bg-emerald-600' : 'text-slate-400 hover:bg-slate-800'}`}>
            <DollarSign size={20} /> Financeiro
          </button>
          <button onClick={() => {setView('orders'); setSelectedOrderId(null); setSelectedProductId(null); setSelectedCustomerId(null); setIsEditingOrder(false); setIsEditingCustomer(false);}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg ${['orders', 'order-detail'].includes(view) ? 'bg-emerald-600' : 'text-slate-400 hover:bg-slate-800'}`}>
            <Receipt size={20} /> Pedidos & Recibos
          </button>
          <button onClick={() => {setView('inventory'); setSelectedOrderId(null); setSelectedProductId(null); setSelectedCustomerId(null); setIsEditingOrder(false); setIsEditingCustomer(false);}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg ${view === 'inventory' ? 'bg-emerald-600' : 'text-slate-400 hover:bg-slate-800'}`}>
            <ClipboardList size={20} /> Estoque
          </button>
          <button onClick={() => {setView('products'); setSelectedOrderId(null); setSelectedProductId(null); setSelectedCustomerId(null); setIsEditingOrder(false); setIsEditingCustomer(false);}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg ${['products', 'product-detail'].includes(view) ? 'bg-emerald-600' : 'text-slate-400 hover:bg-slate-800'}`}>
            <Package size={20} /> Catálogo
          </button>
          <button onClick={() => {setView('customers'); setSelectedOrderId(null); setSelectedProductId(null); setSelectedCustomerId(null); setIsEditingOrder(false); setIsEditingCustomer(false);}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg ${['customers', 'customer-detail'].includes(view) ? 'bg-emerald-600' : 'text-slate-400 hover:bg-slate-800'}`}>
            <Users size={20} /> Clientes
          </button>
        </nav>
        <div className="p-4 border-t border-slate-800">
          <button onClick={() => {setView('settings'); setTempSettings(settings);}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg ${view === 'settings' ? 'bg-emerald-600' : 'text-slate-400 hover:bg-slate-800'}`}>
            <Settings size={20} /> Ajustes
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto relative">
        
        {view === 'dashboard' && (
          <div className="p-6 space-y-8 animate-in fade-in duration-500">
            <header className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-slate-800">Painel Geral</h2>
              <button onClick={() => setView('create-order')} className="bg-emerald-600 text-white px-6 py-2 rounded-lg flex items-center gap-2 font-bold shadow-sm transition-transform active:scale-95">
                <Plus size={20} /> Novo Pedido
              </button>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
                <p className="text-slate-500 text-sm font-medium">Receita Bruta Total</p>
                <h3 className="text-2xl font-black text-slate-900">R$ {dashboardStats.totalRevenue.toFixed(2)}</h3>
              </div>
              <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
                <p className="text-slate-500 text-sm font-medium">Pedidos Hoje</p>
                <h3 className="text-2xl font-black text-slate-900">{dashboardStats.ordersToday}</h3>
              </div>
              <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
                <p className="text-slate-500 text-sm font-medium">Estoque Crítico</p>
                <h3 className="text-2xl font-black text-rose-600">{dashboardStats.lowStockCount}</h3>
              </div>
              <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
                <p className="text-slate-500 text-sm font-medium">Base de Clientes</p>
                <h3 className="text-2xl font-black text-slate-900">{dashboardStats.customerCount}</h3>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold">Pedidos Recentes / Últimos Recibos</h3>
                <button onClick={() => setView('orders')} className="text-emerald-600 text-sm font-bold hover:underline">Ver Todos</button>
              </div>
              <div className="divide-y divide-slate-50">
                {orders.slice(0, 5).map(order => (
                  <div key={order.id} className="py-3 flex justify-between items-center cursor-pointer hover:bg-slate-50 px-2 rounded-lg" onClick={() => {setSelectedOrderId(order.id); setView('order-detail');}}>
                    <div>
                      <p className="font-bold text-slate-800">#{order.orderNumber} - {customers.find(c => c.id === order.customerId)?.name}</p>
                      <p className="text-xs text-slate-400">{new Date(order.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right flex items-center gap-4">
                      <div>
                        <p className="font-bold text-emerald-600">R$ {order.total.toFixed(2)}</p>
                        <Badge status={order.status} />
                      </div>
                      <ChevronRight size={16} className="text-slate-300" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {view === 'finance' && (
          <div className="p-6 space-y-8 animate-in fade-in duration-500">
            <header className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold text-slate-800">Inteligência Financeira</h2>
                <p className="text-slate-500 text-sm">Análise de performance e lucratividade</p>
              </div>
              <div className="bg-white px-4 py-2 rounded-xl border shadow-sm flex items-center gap-4">
                <div className="text-right">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Ticket Médio</p>
                  <p className="text-lg font-black text-indigo-600">R$ {financeData.ticketMedio.toFixed(2)}</p>
                </div>
                <div className="h-8 w-px bg-slate-100"></div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Vendas Totais</p>
                  <p className="text-lg font-black text-slate-900">{financeData.activeOrdersCount}</p>
                </div>
              </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <section className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2 mb-6">
                  <div className="bg-amber-100 p-2 rounded-lg text-amber-600"><Award size={20} /></div>
                  <h3 className="text-lg font-bold text-slate-800">Top 5 - Volume de Vendas (Mais Vendidos)</h3>
                </div>
                <div className="space-y-6">
                  {financeData.mostSold.map((item, idx) => (
                    <div key={item.id} className="space-y-2">
                      <div className="flex justify-between items-end">
                        <p className="text-sm font-bold text-slate-700">{idx + 1}. {item.name}</p>
                        <p className="text-xs font-black text-slate-400">{item.quantity} unidades</p>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-amber-500 rounded-full" 
                          style={{ width: `${(item.quantity / financeData.mostSold[0].quantity) * 100}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                  {financeData.mostSold.length === 0 && <p className="text-center py-10 text-slate-400 italic">Sem dados de venda.</p>}
                </div>
              </section>

              <section className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2 mb-6">
                  <div className="bg-emerald-100 p-2 rounded-lg text-emerald-600"><TrendingUpIcon size={20} /></div>
                  <h3 className="text-lg font-bold text-slate-800">Top 5 - Valor Bruto (Mais Lucrativos)</h3>
                </div>
                <div className="space-y-6">
                  {financeData.mostProfitable.map((item, idx) => (
                    <div key={item.id} className="space-y-2">
                      <div className="flex justify-between items-end">
                        <p className="text-sm font-bold text-slate-700">{idx + 1}. {item.name}</p>
                        <p className="text-xs font-black text-emerald-600 font-mono">R$ {item.revenue.toFixed(2)}</p>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-emerald-500 rounded-full" 
                          style={{ width: `${(item.revenue / financeData.mostProfitable[0].revenue) * 100}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                  {financeData.mostProfitable.length === 0 && <p className="text-center py-10 text-slate-400 italic">Sem dados financeiros.</p>}
                </div>
              </section>
            </div>

            <section className="bg-white p-8 rounded-2xl border border-slate-100 shadow-sm">
              <div className="flex items-center gap-2 mb-6">
                <PieChart className="text-indigo-600" size={20} />
                <h3 className="text-lg font-bold text-slate-800">Divisão de Receita por Meio de Pagamento</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100 flex items-center gap-4">
                  <div className="bg-white p-2 rounded-lg text-indigo-600 shadow-sm"><QrCode size={24} /></div>
                  <div><p className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">PIX</p><p className="text-lg font-black text-indigo-900">R$ {financeData.revenueByMethod[PaymentMethod.PIX].toFixed(2)}</p></div>
                </div>
                <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100 flex items-center gap-4">
                  <div className="bg-white p-2 rounded-lg text-emerald-600 shadow-sm"><Banknote size={24} /></div>
                  <div><p className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">DINHEIRO</p><p className="text-lg font-black text-emerald-900">R$ {financeData.revenueByMethod[PaymentMethod.CASH].toFixed(2)}</p></div>
                </div>
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 flex items-center gap-4">
                  <div className="bg-white p-2 rounded-lg text-blue-600 shadow-sm"><CreditCard size={24} /></div>
                  <div><p className="text-[10px] text-blue-400 font-bold uppercase tracking-wider">CRÉDITO</p><p className="text-lg font-black text-blue-900">R$ {financeData.revenueByMethod[PaymentMethod.CREDIT].toFixed(2)}</p></div>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-4">
                  <div className="bg-white p-2 rounded-lg text-slate-600 shadow-sm"><Wallet size={24} /></div>
                  <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">DÉBITO</p><p className="text-lg font-black text-slate-900">R$ {financeData.revenueByMethod[PaymentMethod.DEBIT].toFixed(2)}</p></div>
                </div>
              </div>
            </section>
          </div>
        )}

        {view === 'customer-detail' && currentCustomer && (
          <div className="p-6 max-w-5xl mx-auto space-y-6 animate-in slide-in-from-right-4 duration-300">
            <header className="flex justify-between items-center">
              <div className="flex items-center gap-4">
                <button onClick={() => {setView('customers'); setIsEditingCustomer(false);}} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                  <ArrowLeft className="text-slate-600" />
                </button>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">{currentCustomer.name}</h2>
                  <p className="text-sm text-slate-500">Ficha Detalhada do Cliente</p>
                </div>
              </div>
              <div className="flex gap-2">
                {!isEditingCustomer ? (
                  <button onClick={() => handleStartEditCustomer(currentCustomer)} className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-indigo-700 font-bold shadow-sm transition-transform active:scale-95"><Edit3 size={18} /> Editar Cadastro</button>
                ) : (
                  <div className="flex gap-2">
                    <button onClick={() => setIsEditingCustomer(false)} className="text-slate-500 font-bold px-4 py-2 hover:bg-slate-100 rounded-lg">Cancelar</button>
                    <button onClick={handleSaveCustomerEdits} className="bg-emerald-600 text-white px-6 py-2 rounded-lg font-bold shadow-lg hover:bg-emerald-700 flex items-center gap-2"><Save size={18} /> Salvar Dados</button>
                  </div>
                )}
              </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1 space-y-6">
                <div className={`bg-white p-6 rounded-2xl border shadow-sm transition-all ${isEditingCustomer ? 'border-indigo-400 ring-4 ring-indigo-50' : 'border-slate-200'}`}>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="bg-emerald-100 p-3 rounded-xl text-emerald-600"><User size={24} /></div>
                    <h3 className="font-bold text-slate-800">Informações de Contato</h3>
                  </div>
                  <div className="space-y-4">
                    {isEditingCustomer ? (
                      <>
                        <div><label className="text-[10px] text-slate-400 uppercase font-bold">Nome / Razão Social</label><input type="text" className="w-full mt-1 p-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" value={editingCustomerData.name || ''} onChange={e => setEditingCustomerData({...editingCustomerData, name: e.target.value})} /></div>
                        <div><label className="text-[10px] text-slate-400 uppercase font-bold">Telefone / WhatsApp</label><input type="text" className="w-full mt-1 p-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" value={editingCustomerData.phone || ''} onChange={e => setEditingCustomerData({...editingCustomerData, phone: e.target.value})} /></div>
                        <div><label className="text-[10px] text-slate-400 uppercase font-bold">Endereço de Entrega</label><textarea className="w-full mt-1 p-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 h-24 resize-none" value={editingCustomerData.address || ''} onChange={e => setEditingCustomerData({...editingCustomerData, address: e.target.value})} /></div>
                        <div><label className="text-[10px] text-slate-400 uppercase font-bold">Documento (CPF/CNPJ)</label><input type="text" className="w-full mt-1 p-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" value={editingCustomerData.document || ''} onChange={e => setEditingCustomerData({...editingCustomerData, document: e.target.value})} /></div>
                      </>
                    ) : (
                      <>
                        <div><p className="text-[10px] text-slate-400 uppercase font-bold">Telefone</p><p className="font-medium text-slate-700">{currentCustomer.phone}</p></div>
                        <div><p className="text-[10px] text-slate-400 uppercase font-bold">Endereço</p><p className="font-medium text-slate-700 leading-relaxed">{currentCustomer.address}</p></div>
                        <div><p className="text-[10px] text-slate-400 uppercase font-bold">Documento</p><p className="font-medium text-slate-700">{currentCustomer.document || 'N/A'}</p></div>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                   <h3 className="text-lg font-bold flex items-center gap-2 mb-6"><History size={20} className="text-emerald-600" /> Histórico de Pedidos (Últimos 5)</h3>
                   <div className="space-y-3">
                    {lastOrdersOfCustomer.length > 0 ? lastOrdersOfCustomer.map(order => (
                      <div key={order.id} className="group flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100 hover:border-emerald-200 transition-all">
                        <div className="flex items-center gap-4"><Calendar size={18} className="text-slate-400" /><div><p className="font-bold text-slate-800">#{order.orderNumber}</p><p className="text-xs text-slate-400">{new Date(order.createdAt).toLocaleDateString()}</p></div></div>
                        <div className="flex items-center gap-6"><div className="text-right"><p className="font-bold text-slate-800">R$ {order.total.toFixed(2)}</p><Badge status={order.status} /></div><button onClick={() => {setSelectedOrderId(order.id); setView('order-detail');}} className="p-2 text-emerald-600 hover:bg-emerald-100 rounded-lg"><ExternalLink size={20} /></button></div>
                      </div>
                    )) : (<p className="text-center py-10 text-slate-400 italic">Nenhum pedido registrado.</p>)}
                   </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'order-detail' && selectedOrder && (
          <div className="p-6 max-w-4xl mx-auto space-y-6 pb-20 animate-in fade-in duration-300">
            <header className="flex justify-between items-center no-print gap-4 flex-wrap">
              <button onClick={() => {setView('orders'); setIsEditingOrder(false);}} className="p-2 hover:bg-slate-100 rounded-full transition-colors flex items-center gap-2 text-slate-600 font-bold"><ArrowLeft /> Voltar</button>
              {!isEditingOrder ? (
                <div className="flex gap-2 items-center flex-wrap">
                  <select className={`px-3 py-2 rounded-lg border text-sm font-bold outline-none ${STATUS_COLORS[selectedOrder.status]}`} value={selectedOrder.status} onChange={(e) => handleUpdateOrderStatus(selectedOrder.id, e.target.value as OrderStatus)}>{Object.values(OrderStatus).map(s => <option key={s} value={s}>{s}</option>)}</select>
                  <button onClick={() => handleEditOrder(selectedOrder)} className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-indigo-700 font-bold shadow-sm transition-transform active:scale-95"><Edit3 size={18} /> Editar</button>
                  <button onClick={() => handleShareWhatsApp(selectedOrder)} className="bg-emerald-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-emerald-700 font-bold shadow-sm transition-transform active:scale-95"><Share2 size={18} /> WhatsApp</button>
                  <button onClick={() => handleDownloadPDF(selectedOrder)} className="bg-rose-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-rose-700 font-bold shadow-sm transition-transform active:scale-95"><FileDown size={18} /> PDF</button>
                  <button onClick={handlePrintDirect} className="bg-slate-800 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-slate-900 shadow-lg font-bold transition-transform active:scale-95"><Printer size={18} /> Imprimir Recibo</button>
                </div>
              ) : (
                <div className="flex gap-2 items-center">
                   <button onClick={() => setIsEditingOrder(false)} className="text-slate-500 font-bold px-4 py-2 hover:bg-slate-100 rounded-lg">Cancelar</button>
                   <button onClick={handleSaveOrderEdits} className="bg-emerald-600 text-white px-6 py-2 rounded-lg font-bold shadow-lg hover:bg-emerald-700 flex items-center gap-2"><Save size={18} /> Salvar Alterações</button>
                </div>
              )}
            </header>

            <div className={`bg-white p-10 shadow-lg border rounded-xl transition-all ${isEditingOrder ? 'border-indigo-400 ring-4 ring-indigo-50' : 'border-slate-200'}`}>
              <div ref={receiptRef} className="printable-area">
                <div className="flex justify-between items-start border-b-2 border-slate-900 pb-6 mb-8 receipt-section">
                  <div><h1 className="text-2xl font-black uppercase tracking-tight">{settings.name}</h1><p className="text-sm text-slate-600">{settings.address}</p><p className="text-sm text-slate-600">Fone: {settings.phone} | {settings.document}</p></div>
                  <div className="text-right"><div className="bg-slate-100 p-2 rounded mb-2 border border-slate-200"><p className="text-[10px] text-slate-500 uppercase font-bold">Documento Interno</p><p className="text-xl font-black">RECIBO DE VENDA #{selectedOrder.orderNumber}</p></div><p className="text-xs text-slate-500">Data de Emissão: {new Date(selectedOrder.createdAt).toLocaleString('pt-BR')}</p></div>
                </div>
                <div className="grid grid-cols-2 gap-8 mb-8 text-sm receipt-section">
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-100"><h4 className="font-bold text-slate-400 uppercase text-xs mb-2 border-b pb-1">Identificação do Cliente</h4><p className="font-bold text-slate-800 text-base">{selectedOrderCustomer?.name}</p><p>Fone: {selectedOrderCustomer?.phone}</p><p>Endereço: {selectedOrderCustomer?.address}</p></div>
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-100"><h4 className="font-bold text-slate-400 uppercase text-xs mb-2 border-b pb-1">Pagamento & Termos</h4><p className="font-bold text-emerald-700 text-lg mb-1">{selectedOrder.paymentMethod}</p><p className="text-slate-600 italic text-xs">{selectedOrder.notes || 'Sem observações.'}</p></div>
                </div>
                <table className="w-full text-left mb-8 receipt-section">
                  <thead className="border-b-2 border-slate-900"><tr className="text-[10px] font-black uppercase text-slate-500"><th className="py-2">Descrição do Produto</th><th className="py-2 text-center w-24">Qtd</th><th className="py-2 text-right">Preço Unit.</th><th className="py-2 text-right">Valor Total</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{(isEditingOrder ? editingOrderItems : selectedOrder.items).map((item, idx) => (<tr key={idx} className="text-sm"><td className="py-3 font-medium text-slate-800">{item.name}</td><td className="py-3 text-center">{item.quantity}</td><td className="py-3 text-right text-slate-500 font-mono">R$ {item.price.toFixed(2)}</td><td className="py-3 text-right font-black text-slate-900">R$ {item.total.toFixed(2)}</td></tr>))}</tbody>
                </table>
                <div className="flex justify-end mb-12 receipt-section"><div className="w-64 space-y-3"><div className="flex justify-between border-b border-slate-100 pb-2 text-slate-500 text-sm"><span>Subtotal Bruto</span><span className="font-mono font-bold">R$ {selectedOrder.subtotal.toFixed(2)}</span></div><div className="flex justify-between border-b border-slate-100 pb-2 items-center"><span className="text-rose-600 text-sm font-bold">Desconto (-)</span><span className="text-rose-600 font-mono font-bold">- R$ {selectedOrder.discount.toFixed(2)}</span></div><div className="flex justify-between pt-4 items-center"><span className="text-xl font-black text-slate-900">TOTAL LÍQUIDO</span><span className="text-2xl font-black text-emerald-700 font-mono">R$ {selectedOrder.total.toFixed(2)}</span></div></div></div>
                <div className="border-t-2 border-dashed border-slate-300 pt-6 text-center receipt-section"><div className="flex justify-around mb-8"><div className="w-48 border-t border-slate-300 pt-2 text-[10px] text-slate-400 font-bold uppercase">Assinatura do Recebedor</div><div className="w-48 border-t border-slate-300 pt-2 text-[10px] text-slate-400 font-bold uppercase">Carimbo da Empresa</div></div><p className="text-[9px] text-slate-400 uppercase font-black tracking-widest">ESTE DOCUMENTO NÃO É NOTA FISCAL • COMPROVANTE DE CONFERÊNCIA LOGÍSTICA</p></div>
              </div>
            </div>
          </div>
        )}

        {view === 'orders' && selectedOrderId === null && (
          <div className="p-6 space-y-6 animate-in fade-in duration-300">
            <header className="flex justify-between items-center">
              <div><h2 className="text-2xl font-bold text-slate-800">Vendas & Recibos</h2><p className="text-slate-500 text-sm">Gerencie o faturamento</p></div>
              <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><input type="text" placeholder="Buscar pedido..." className="pl-10 pr-4 py-2 border rounded-xl outline-none w-80 shadow-sm" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></div>
            </header>
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-100"><tr className="text-xs uppercase text-slate-400 font-bold"><th className="p-4">Nº Pedido</th><th className="p-4">Cliente</th><th className="p-4">Valor</th><th className="p-4 text-center">Pagamento</th><th className="p-4">Status</th><th className="p-4 text-right"></th></tr></thead>
                <tbody className="divide-y divide-slate-100">{filteredOrders.map(order => (
                  <tr key={order.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="p-4 text-emerald-600 font-black">#{order.orderNumber}</td>
                    <td className="p-4 font-medium"><button onClick={() => {setSelectedCustomerId(order.customerId); setView('customer-detail');}} className="hover:text-emerald-600 hover:underline">{customers.find(c => c.id === order.customerId)?.name}</button></td>
                    <td className="p-4 font-black text-slate-700 font-mono">R$ {order.total.toFixed(2)}</td>
                    <td className="p-4 text-center"><span className="text-[10px] font-bold bg-slate-100 px-2 py-1 rounded">{order.paymentMethod}</span></td>
                    <td className="p-4"><Badge status={order.status} /></td>
                    <td className="p-4 text-right flex justify-end gap-2"><button onClick={() => {setSelectedOrderId(order.id); setView('order-detail');}} className="bg-slate-100 p-2 rounded-lg text-slate-600 hover:bg-emerald-600 hover:text-white transition-all flex items-center gap-2 text-xs font-bold"><Receipt size={16} /> Emitir Recibo</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        )}

        {view === 'inventory' && (
          <div className="p-6 space-y-6">
            <h2 className="text-2xl font-bold text-slate-800">Controle de Estoque</h2>
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-100"><tr><th className="p-4 font-bold">SKU</th><th className="p-4 font-bold">Produto</th><th className="p-4 font-bold">Qtd Atual</th><th className="p-4 font-bold text-right">Ações</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{products.map(p => (<tr key={p.id}><td className="p-4 font-mono text-xs">{p.sku}</td><td className="p-4 font-medium">{p.name}</td><td className="p-4 font-black"><span className={`${p.stock <= 10 ? 'text-rose-600' : 'text-slate-700'}`}>{p.stock} {p.unit}</span></td><td className="p-4 text-right"><button onClick={() => {setSelectedProductId(p.id); setView('product-detail');}} className="text-emerald-600 font-bold text-xs hover:bg-emerald-50 px-3 py-1 rounded-full transition-colors flex items-center gap-1 ml-auto"><History size={14} /> Histórico & Ajuste</button></td></tr>))}</tbody>
              </table>
            </div>
          </div>
        )}

        {view === 'products' && (
          <div className="p-6 space-y-6">
            <header className="flex justify-between items-center"><h2 className="text-2xl font-bold text-slate-800">Catálogo</h2><button onClick={() => setIsProductModalOpen(true)} className="bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold shadow-sm transition-transform active:scale-95">Novo Produto</button></header>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">{products.map(p => (
              <div key={p.id} onClick={() => {setSelectedProductId(p.id); setView('product-detail');}} className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group">
                <div className="flex justify-between items-start mb-2"><h3 className="font-bold text-slate-800 group-hover:text-emerald-700 transition-colors">{p.name}</h3><ChevronRight size={16} className="text-slate-300 group-hover:translate-x-1 transition-transform" /></div>
                <p className="text-xs text-slate-400 mb-2">{p.sku} | {p.category}</p>
                <div className="flex justify-between items-end border-t pt-4"><div><p className="text-[10px] text-slate-400 uppercase font-bold">Preço</p><p className="text-lg font-black text-emerald-600 font-mono">R$ {p.price.toFixed(2)}</p></div><div className="text-right"><p className="text-[10px] text-slate-400 uppercase font-bold">Estoque</p><p className={`text-sm font-bold ${p.stock <= 10 ? 'text-rose-600' : 'text-slate-700'}`}>{p.stock} {p.unit}</p></div></div>
              </div>
            ))}</div>
          </div>
        )}

        {view === 'customers' && (
          <div className="p-6 space-y-6">
            <header className="flex justify-between items-center"><h2 className="text-2xl font-bold text-slate-800">Meus Clientes</h2><button onClick={() => setIsCustomerModalOpen(true)} className="bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold shadow-sm transition-transform active:scale-95">Novo Cliente</button></header>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">{customers.map(c => (
              <div key={c.id} onClick={() => {setSelectedCustomerId(c.id); setView('customer-detail');}} className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group">
                <div className="flex justify-between items-start mb-4"><div className="bg-emerald-50 p-2 rounded-lg text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors"><User size={20} /></div><ChevronRight size={16} className="text-slate-300" /></div>
                <h3 className="font-bold text-slate-800 group-hover:text-emerald-600 transition-colors mb-1">{c.name}</h3><p className="text-sm text-slate-500 mb-3">{c.phone}</p><p className="text-xs text-slate-400 border-t pt-3 truncate">{c.address}</p>
              </div>
            ))}</div>
          </div>
        )}

        {view === 'settings' && (
          <div className="p-6 max-w-2xl mx-auto space-y-6">
            <header className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-slate-800">Ajustes da Empresa</h2>
              <button onClick={handleSaveSettings} className="bg-emerald-600 text-white px-6 py-2 rounded-xl flex items-center gap-2 font-bold shadow-lg hover:bg-emerald-700 transition-all"><Save size={18} /> Salvar Ajustes</button>
            </header>
            <div className="bg-white p-8 rounded-2xl border border-slate-100 shadow-sm space-y-6">
              <div className="grid grid-cols-1 gap-6">
                <div><label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Razão Social / Nome Fantasia</label><input type="text" value={tempSettings.name} onChange={e => setTempSettings({...tempSettings, name: e.target.value})} className="w-full mt-2 p-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" /></div>
                <div><label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Documento (CNPJ/CPF)</label><input type="text" value={tempSettings.document} onChange={e => setTempSettings({...tempSettings, document: e.target.value})} className="w-full mt-2 p-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" /></div>
                <div><label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Telefone de Contato Profissional</label><input type="text" value={tempSettings.phone} onChange={e => setTempSettings({...tempSettings, phone: e.target.value})} className="w-full mt-2 p-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" /></div>
                <div><label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Endereço Completo (Matriz/Depósito)</label><textarea rows={3} value={tempSettings.address} onChange={e => setTempSettings({...tempSettings, address: e.target.value})} className="w-full mt-2 p-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 resize-none" /></div>
              </div>
            </div>
          </div>
        )}

        {view === 'create-order' && (
          <div className="p-6 space-y-6 pb-20"><header className="flex items-center gap-4"><button onClick={() => setView('dashboard')} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><ArrowLeft /></button><h2 className="text-2xl font-bold text-slate-800">Novo Pedido</h2></header><div className="grid grid-cols-1 lg:grid-cols-3 gap-6"><div className="lg:col-span-2 space-y-6"><div className="bg-white p-6 rounded-xl border shadow-sm"><h3 className="font-bold mb-4 flex items-center gap-2"><Users size={18} className="text-emerald-600"/> Cliente</h3><select value={newOrderCustomer} onChange={e => setNewOrderCustomer(e.target.value)} className="w-full p-3 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"><option value="">Selecione o destinatário...</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div className="bg-white p-6 rounded-xl border shadow-sm"><h3 className="font-bold mb-4 flex items-center gap-2"><Package size={18} className="text-emerald-600"/> Adicionar Itens</h3><div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-2 scrollbar-thin">{products.map(p => (<div key={p.id} onClick={() => p.stock > 0 ? handleAddProductToOrder(p) : alert('Estoque esgotado!')} className={`p-4 border rounded-xl cursor-pointer transition-all active:scale-95 flex justify-between items-center group ${p.stock > 0 ? 'hover:bg-emerald-50' : 'opacity-40'}`}><div><p className="font-black text-sm text-slate-700">{p.name}</p><p className="text-xs text-emerald-600 font-bold font-mono">R$ {p.price.toFixed(2)}</p><p className="text-[10px] text-slate-400">Saldo: {p.stock} {p.unit}</p></div>{p.stock > 0 ? <Plus size={16} className="text-slate-300 group-hover:text-emerald-600" /> : <AlertTriangle size={16} className="text-rose-400" />}</div>))}</div></div><div className="bg-white p-6 rounded-xl border shadow-sm"><h3 className="font-bold mb-4 flex items-center gap-2"><CreditCard size={18} className="text-emerald-600"/> Meio de Pagamento</h3><div className="grid grid-cols-2 md:grid-cols-4 gap-2">{Object.values(PaymentMethod).map(method => (<button key={method} onClick={() => setNewOrderPayment(method)} className={`p-3 border-2 rounded-xl font-black text-[10px] uppercase transition-all ${newOrderPayment === method ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-md' : 'border-slate-100 text-slate-400'}`}>{method}</button>))}</div></div></div><div className="bg-white p-6 rounded-2xl border shadow-xl sticky top-6 h-fit border-emerald-100"><h3 className="font-black text-slate-900 mb-6 uppercase tracking-wider text-xs">Checkout</h3><div className="space-y-4 max-h-60 overflow-y-auto mb-6 pr-1 scrollbar-thin">{newOrderItems.length === 0 ? <p className="text-center py-10 text-slate-300 text-xs italic uppercase">Carrinho vazio</p> : (newOrderItems.map(item => (<div key={item.productId} className="flex justify-between items-center gap-4 bg-slate-50 p-3 rounded-lg border border-slate-100"><div className="flex-1"><p className="font-bold text-slate-800 text-xs truncate">{item.name}</p><p className="text-[10px] text-slate-400">R$ {item.price.toFixed(2)}</p></div><div className="flex items-center gap-2"><button onClick={() => handleUpdateOrderItemQty(item.productId, item.quantity - 1)} className="p-1 hover:bg-slate-200 rounded"><Minus size={12}/></button><span className="font-bold text-xs">{item.quantity}</span><button onClick={() => handleUpdateOrderItemQty(item.productId, item.quantity + 1)} className="p-1 hover:bg-slate-200 rounded"><Plus size={12}/></button></div><p className="font-black text-xs text-slate-900 font-mono">R${item.total.toFixed(2)}</p></div>)))}</div><div className="border-t pt-6 space-y-4"><div className="flex justify-between font-black text-2xl text-emerald-700 tracking-tight"><span>Total</span><span className="font-mono">R${newOrderItems.reduce((acc, i) => acc + i.total, 0).toFixed(2)}</span></div><button onClick={handleSaveOrder} disabled={!newOrderCustomer || newOrderItems.length === 0 || !newOrderPayment} className="w-full bg-emerald-600 text-white font-black py-4 rounded-2xl disabled:opacity-30 shadow-xl shadow-emerald-500/20 hover:bg-emerald-700 transition-all uppercase tracking-widest text-sm">Finalizar Pedido</button></div></div></div></div>
        )}

        {view === 'product-detail' && selectedProduct && (
          <div className="p-6 max-w-5xl mx-auto space-y-6 pb-20 animate-in slide-in-from-right-4 duration-300"><header className="flex justify-between items-center no-print"><button onClick={() => setView('products')} className="p-2 hover:bg-slate-100 rounded-full transition-colors flex items-center gap-2 text-slate-600 font-bold"><ArrowLeft /> Catálogo</button></header><div className="grid grid-cols-1 lg:grid-cols-3 gap-6"><div className="lg:col-span-2 space-y-6"><div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm"><div className="flex justify-between items-start mb-6"><div><h2 className="text-3xl font-black text-slate-900 uppercase tracking-tight">{selectedProduct.name}</h2><p className="text-slate-500 font-mono text-sm">{selectedProduct.sku}</p></div><div className="text-right"><p className="text-[10px] text-slate-400 font-bold uppercase">Preço</p><p className="text-3xl font-black text-emerald-600 font-mono">R$ {selectedProduct.price.toFixed(2)}</p></div></div><div className="grid grid-cols-3 gap-4 border-t pt-6"><div className="bg-slate-50 p-4 rounded-xl text-center"><p className="text-[10px] text-slate-400 font-bold mb-1 uppercase">Saldo</p><p className="text-2xl font-black">{selectedProduct.stock} <span className="text-xs font-normal text-slate-400">{selectedProduct.unit}</span></p></div><div className="bg-emerald-50 p-4 rounded-xl text-center"><p className="text-[10px] text-emerald-600 font-bold mb-1 uppercase">Entradas</p><p className="text-2xl font-black text-emerald-700">{selectedProduct.movements?.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0) || 0}</p></div><div className="bg-rose-50 p-4 rounded-xl text-center"><p className="text-[10px] text-rose-600 font-bold mb-1 uppercase">Vendas</p><p className="text-2xl font-black text-rose-700">{selectedProduct.movements?.filter(m => m.type === 'OUT').reduce((acc, m) => acc + m.quantity, 0) || 0}</p></div></div></div><div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm"><h3 className="text-lg font-bold flex items-center gap-2 mb-6 text-slate-800"><History size={20} className="text-emerald-600" /> Histórico</h3><div className="space-y-3">{selectedProduct.movements?.map(m => (<div key={m.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100"><div className="flex items-center gap-3"><div className={`p-2 rounded-lg ${m.type === 'IN' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>{m.type === 'IN' ? <ArrowUpRight size={18}/> : <ArrowDownRight size={18}/>}</div><div><p className="font-bold text-slate-800 text-xs">{m.reason}</p><p className="text-[10px] text-slate-400">{new Date(m.date).toLocaleString()}</p></div></div><div className={`font-black ${m.type === 'IN' ? 'text-emerald-600' : 'text-rose-600'}`}>{m.type === 'IN' ? '+' : '-'}{m.quantity}</div></div>))}</div></div></div><div className="bg-slate-900 text-white p-8 rounded-2xl shadow-2xl space-y-6"><h3 className="font-black flex items-center gap-2 text-emerald-400 uppercase tracking-widest text-sm"><TrendingUp size={18} /> Ajustar Estoque</h3><div><label className="text-[10px] uppercase font-bold text-slate-500">Quantidade</label><input type="number" value={adjustmentQty || ''} onChange={e => setAdjustmentQty(Number(e.target.value))} className="w-full bg-slate-800 border-slate-700 rounded-xl p-4 text-white font-black text-2xl outline-none" placeholder="0" /></div><div><label className="text-[10px] uppercase font-bold text-slate-500">Finalidade</label><input type="text" value={adjustmentReason} onChange={e => setAdjustmentReason(e.target.value)} className="w-full bg-slate-800 border-slate-700 rounded-xl p-4 text-white outline-none" placeholder="Ex: Compra fornecedor..." /></div><div className="grid grid-cols-2 gap-3 pt-4"><button onClick={() => handleStockAdjustment('IN')} className="bg-emerald-600 hover:bg-emerald-500 py-4 rounded-xl font-bold flex flex-col items-center"><ArrowUpRight size={20}/> Entrada</button><button onClick={() => handleStockAdjustment('OUT')} className="bg-rose-600 hover:bg-rose-500 py-4 rounded-xl font-bold flex flex-col items-center"><ArrowDownRight size={20}/> Saída</button></div></div></div></div>
        )}

      </main>

      <Modal isOpen={isCustomerModalOpen} onClose={() => setIsCustomerModalOpen(false)} title="Novo Cliente">
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          <input required placeholder="Razão Social / Nome Fantasia" value={tempCustomer.name || ''} onChange={e => setTempCustomer({...tempCustomer, name: e.target.value})} className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
          <input required placeholder="WhatsApp / Contato" value={tempCustomer.phone || ''} onChange={e => setTempCustomer({...tempCustomer, phone: e.target.value})} className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
          <input placeholder="Logradouro Completo" value={tempCustomer.address || ''} onChange={e => setTempCustomer({...tempCustomer, address: e.target.value})} className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
          <button type="submit" className="w-full bg-emerald-600 text-white font-black py-4 rounded-xl hover:bg-emerald-700 shadow-lg uppercase tracking-wider">Registrar Cliente</button>
        </form>
      </Modal>

      <Modal isOpen={isProductModalOpen} onClose={() => setIsProductModalOpen(false)} title="Novo SKU no Catálogo">
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <input required placeholder="Denominação do Produto" value={tempProduct.name || ''} onChange={e => setTempProduct({...tempProduct, name: e.target.value})} className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" />
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Preço Venda" type="number" step="0.01" value={tempProduct.price || ''} onChange={e => setTempProduct({...tempProduct, price: Number(e.target.value)})} className="w-full p-3 border rounded-xl outline-none" />
            <input placeholder="Und (un, kg, cx)" value={tempProduct.unit || 'un'} onChange={e => setTempProduct({...tempProduct, unit: e.target.value})} className="w-full p-3 border rounded-xl outline-none" />
          </div>
          <input placeholder="Estoque Inicial" type="number" value={tempProduct.stock || ''} onChange={e => setTempProduct({...tempProduct, stock: Number(e.target.value)})} className="w-full p-3 border rounded-xl outline-none" />
          <input placeholder="Código SKU / Ref" value={tempProduct.sku || ''} onChange={e => setTempProduct({...tempProduct, sku: e.target.value})} className="w-full p-3 border rounded-xl outline-none" />
          <button type="submit" className="w-full bg-emerald-600 text-white font-black py-4 rounded-xl hover:bg-emerald-700 shadow-lg uppercase tracking-wider">Cadastrar SKU</button>
        </form>
      </Modal>

    </div>
  );
};

export default App;

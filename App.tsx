
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  LayoutDashboard, 
  Lock,
  LogOut,
  Shield,
  Truck,
  Monitor,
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
  ChevronRight,
  ClipboardList,
  CreditCard,
  Banknote,
  QrCode,
  Wallet,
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
  Award,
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

// --- Utilitários de Persistência ---
const STORAGE_KEYS = {
  CUSTOMERS: 'dist_customers_v2',
  PRODUCTS: 'dist_products_v2',
  ORDERS: 'dist_orders_v2',
  SETTINGS: 'dist_settings_v2',
  USER_ROLE: 'dist_user_role_v2',
  ADMIN_PASSWORD: 'dist_admin_password_v2'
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

// --- Componentes Compartilhados ---
const Badge: React.FC<{ status: OrderStatus }> = ({ status }) => (
  <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${STATUS_COLORS[status]}`}>
    {status}
  </span>
);

const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm no-print">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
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
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] no-print">
      <div className="bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-slate-700 animate-in slide-in-from-top-4">
        <CheckCircle size={18} className="text-emerald-400" />
        <span className="font-medium text-sm">{message}</span>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const receiptRef = useRef<HTMLDivElement>(null);
  
  // Navegação
  const [view, setView] = useState<'dashboard' | 'customers' | 'products' | 'orders' | 'create-order' | 'order-detail' | 'settings' | 'inventory' | 'product-detail' | 'customer-detail' | 'finance'>('dashboard');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  
  // Estados Locais
  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [editingOrderItems, setEditingOrderItems] = useState<OrderItem[]>([]);
  const [editingOrderDiscount, setEditingOrderDiscount] = useState(0);
  const [editingOrderNotes, setEditingOrderNotes] = useState('');
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);
  const [editingCustomerData, setEditingCustomerData] = useState<Partial<Customer>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  
  // Dados Principais
  const [customers, setCustomers] = useState<Customer[]>(() => load(STORAGE_KEYS.CUSTOMERS, []));
  const [products, setProducts] = useState<Product[]>(() => load(STORAGE_KEYS.PRODUCTS, []));
  const [orders, setOrders] = useState<Order[]>(() => load(STORAGE_KEYS.ORDERS, []));
  const [settings, setSettings] = useState<CompanySettings>(() => load(STORAGE_KEYS.SETTINGS, INITIAL_COMPANY_SETTINGS));
  const [tempSettings, setTempSettings] = useState<CompanySettings>(settings);
  
  // Autenticação
  const [userRole, setUserRole] = useState<'admin' | 'cashier' | 'delivery' | null>(() => load(STORAGE_KEYS.USER_ROLE, null));
  const [adminPassword, setAdminPassword] = useState<string>(() => load(STORAGE_KEYS.ADMIN_PASSWORD, '123456'));
  const [tempAdminPassword, setTempAdminPassword] = useState<string>(adminPassword);
  const [showAdminPasswordPrompt, setShowAdminPasswordPrompt] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  
  // Modais
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [tempCustomer, setTempCustomer] = useState<Partial<Customer>>({});
  const [tempProduct, setTempProduct] = useState<Partial<Product>>({});
  const [adjustmentQty, setAdjustmentQty] = useState<number>(0);
  const [adjustmentReason, setAdjustmentReason] = useState<string>('');

  // Persistência automática
  useEffect(() => save(STORAGE_KEYS.CUSTOMERS, customers), [customers]);
  useEffect(() => save(STORAGE_KEYS.PRODUCTS, products), [products]);
  useEffect(() => save(STORAGE_KEYS.ORDERS, orders), [orders]);
  useEffect(() => save(STORAGE_KEYS.SETTINGS, settings), [settings]);
  useEffect(() => save(STORAGE_KEYS.USER_ROLE, userRole), [userRole]);
  useEffect(() => save(STORAGE_KEYS.ADMIN_PASSWORD, adminPassword), [adminPassword]);

  // Criação de Pedido
  const [newOrderCustomer, setNewOrderCustomer] = useState<string>('');
  const [newOrderItems, setNewOrderItems] = useState<OrderItem[]>([]);
  const [newOrderNotes, setNewOrderNotes] = useState('');
  const [newOrderDiscount, setNewOrderDiscount] = useState(0);
  const [newOrderPayment, setNewOrderPayment] = useState<PaymentMethod | null>(null);

  // --- Motor de Inteligência Financeira ---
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

    return { totalRevenue, ticketMedio, activeOrdersCount: activeOrders.length, revenueByMethod, mostSold, mostProfitable };
  }, [orders]);

  // --- Handlers de Ação ---
  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempCustomer.name || !tempCustomer.phone) return;
    const newCustomer: Customer = {
      id: Math.random().toString(36).substr(2, 9),
      name: tempCustomer.name,
      phone: tempCustomer.phone,
      address: tempCustomer.address || '',
      document: tempCustomer.document || ''
    };
    setCustomers([...customers, newCustomer]);
    setTempCustomer({});
    setIsCustomerModalOpen(false);
    setToastMessage('Cliente cadastrado!');
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempProduct.name || !tempProduct.price) return;
    const newProduct: Product = {
      id: Math.random().toString(36).substr(2, 9),
      sku: `PROD-${Math.floor(1000 + Math.random() * 9000)}`,
      name: tempProduct.name,
      category: 'Geral',
      price: tempProduct.price,
      unit: 'UN',
      stock: tempProduct.stock || 0,
      movements: [{
        id: Math.random().toString(36).substr(2, 9),
        type: 'IN',
        quantity: tempProduct.stock || 0,
        reason: 'Saldo Inicial',
        date: new Date().toISOString()
      }]
    };
    setProducts([...products, newProduct]);
    setTempProduct({});
    setIsProductModalOpen(false);
    setToastMessage('Produto adicionado ao catálogo!');
  };

  const handleStockAdjustment = (type: 'IN' | 'OUT') => {
    if (!selectedProductId || adjustmentQty <= 0) return;
    setProducts(prev => prev.map(p => {
      if (p.id === selectedProductId) {
        const newStock = type === 'IN' ? p.stock + adjustmentQty : p.stock - adjustmentQty;
        const movement: StockMovement = {
          id: Math.random().toString(36).substr(2, 9),
          type, quantity: adjustmentQty,
          reason: adjustmentReason || (type === 'IN' ? 'Entrada Manual' : 'Saída Manual'),
          date: new Date().toISOString()
        };
        return { ...p, stock: newStock, movements: [movement, ...(p.movements || [])] };
      }
      return p;
    }));
    setAdjustmentQty(0);
    setAdjustmentReason('');
    setToastMessage(`Movimentação de estoque concluída!`);
  };

  const handleSaveOrder = () => {
    if (!newOrderCustomer || newOrderItems.length === 0 || !newOrderPayment) return;
    const subtotal = newOrderItems.reduce((acc, i) => acc + i.total, 0);
    const total = subtotal - newOrderDiscount;
    const newOrder: Order = {
      id: Math.random().toString(36).substr(2, 9),
      orderNumber: orders.length + 1001,
      customerId: newOrderCustomer,
      items: newOrderItems,
      status: OrderStatus.PENDING,
      paymentMethod: newOrderPayment,
      subtotal, discount: newOrderDiscount, total,
      notes: newOrderNotes,
      createdAt: new Date().toISOString()
    };
    
    setProducts(prev => prev.map(p => {
      const soldItem = newOrderItems.find(i => i.productId === p.id);
      if (soldItem) {
        const mov: StockMovement = { 
          id: Math.random().toString(36).substr(2, 9), 
          type: 'OUT', 
          quantity: soldItem.quantity, 
          reason: `Venda #${newOrder.orderNumber}`, 
          date: new Date().toISOString() 
        };
        return { ...p, stock: p.stock - soldItem.quantity, movements: [mov, ...(p.movements || [])] };
      }
      return p;
    }));

    setOrders([newOrder, ...orders]);
    setNewOrderItems([]);
    setNewOrderCustomer('');
    setView('orders');
    setToastMessage('Pedido registrado e estoque baixado!');
  };

  const handlePrintDirect = () => window.print();

  const handleDownloadPDF = async (order: Order) => {
    if (!receiptRef.current) return;
    setToastMessage("Preparando PDF...");
    try {
      const canvas = await html2canvas(receiptRef.current, { scale: 2, useCORS: true });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Recibo_${order.orderNumber}.pdf`);
      setToastMessage("Download concluído!");
    } catch (e) {
      setToastMessage("Erro ao gerar PDF.");
    }
  };

  const handleSaveSettings = () => {
    if (tempAdminPassword.length < 6) {
      setToastMessage('A senha do administrador deve ter pelo menos 6 caracteres.');
      return;
    }
    setSettings(tempSettings);
    setAdminPassword(tempAdminPassword);
    setToastMessage('Ajustes da empresa salvos com sucesso!');
  };

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const customer = customers.find(c => c.id === o.customerId);
      const search = searchTerm.toLowerCase();
      return o.orderNumber.toString().includes(search) || customer?.name.toLowerCase().includes(search);
    });
  }, [orders, customers, searchTerm]);

  // Selecionados
  const selectedOrder = orders.find(o => o.id === selectedOrderId);
  const selectedOrderCustomer = customers.find(c => c.id === selectedOrder?.customerId);
  const currentCustomer = customers.find(c => c.id === selectedCustomerId);
  const selectedProduct = products.find(p => p.id === selectedProductId);

  const handleLogin = (role: 'admin' | 'cashier' | 'delivery') => {
    if (role === 'admin') {
      setShowAdminPasswordPrompt(true);
      return;
    }
    setUserRole(role);
    if (role === 'delivery') {
      setView('orders');
    } else {
      setView('dashboard');
    }
  };

  const handleAdminPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPasswordInput === adminPassword) {
      setUserRole('admin');
      setView('dashboard');
      setShowAdminPasswordPrompt(false);
      setAdminPasswordInput('');
      setPasswordError('');
    } else {
      setPasswordError('Senha incorreta.');
    }
  };

  const handleUpdateOrderStatus = (orderId: string, newStatus: OrderStatus) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
    setToastMessage(`Status atualizado com sucesso!`);
  };

  const handleLogout = () => {
    setUserRole(null);
    setView('dashboard');
  };

  if (!userRole) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        {showAdminPasswordPrompt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm no-print">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 animate-in zoom-in-95 duration-200">
              <h2 className="text-2xl font-black mb-4">Senha do Administrador</h2>
              <form onSubmit={handleAdminPasswordSubmit}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">Digite a senha</label>
                    <input
                      type="password"
                      autoFocus
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
                      value={adminPasswordInput}
                      onChange={e => setAdminPasswordInput(e.target.value)}
                    />
                    {passwordError && <p className="text-rose-500 text-sm font-bold mt-2">{passwordError}</p>}
                  </div>
                  <div className="flex gap-3 justify-end mt-8">
                    <button type="button" onClick={() => {setShowAdminPasswordPrompt(false); setAdminPasswordInput(''); setPasswordError('');}} className="px-6 py-3 font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors">Cancelar</button>
                    <button type="submit" className="bg-slate-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-black transition-colors">Acessar</button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
        <div className="max-w-4xl w-full space-y-8 animate-in fade-in duration-500">
          <div className="text-center space-y-2">
            <div className="bg-slate-900 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto shadow-2xl mb-6">
              <Lock size={40} className="text-emerald-400" />
            </div>
            <h1 className="text-4xl font-black tracking-tighter text-slate-900">Acesso ao Sistema</h1>
            <p className="text-slate-500 font-medium">Selecione seu perfil para continuar</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
            <button onClick={() => handleLogin('cashier')} className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-emerald-200 transition-all group flex flex-col items-center text-center">
              <div className="bg-emerald-50 p-5 rounded-2xl text-emerald-600 mb-6 group-hover:scale-110 group-hover:bg-emerald-100 transition-all"><Monitor size={36} /></div>
              <h3 className="text-xl font-black text-slate-800 mb-2">Operador de Caixa</h3>
              <p className="text-sm text-slate-500">Frente de caixa, pedidos e catálogo</p>
            </button>
            <button onClick={() => handleLogin('delivery')} className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-amber-200 transition-all group flex flex-col items-center text-center">
              <div className="bg-amber-50 p-5 rounded-2xl text-amber-600 mb-6 group-hover:scale-110 group-hover:bg-amber-100 transition-all"><Truck size={36} /></div>
              <h3 className="text-xl font-black text-slate-800 mb-2">Entregador</h3>
              <p className="text-sm text-slate-500">Gestão de entregas e rotas</p>
            </button>
            <button onClick={() => handleLogin('admin')} className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-indigo-200 transition-all group flex flex-col items-center text-center">
              <div className="bg-indigo-50 p-5 rounded-2xl text-indigo-600 mb-6 group-hover:scale-110 group-hover:bg-indigo-100 transition-all"><Shield size={36} /></div>
              <h3 className="text-xl font-black text-slate-800 mb-2">Administrador</h3>
              <p className="text-sm text-slate-500">Acesso total e financeiro</p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}

      {/* Menu Lateral */}
      <aside className="no-print w-full md:w-64 bg-slate-900 text-white flex-shrink-0 flex flex-col h-screen sticky top-0 border-r border-slate-800">
        <div className="p-8 border-b border-slate-800 flex items-center gap-3">
          <div className="bg-emerald-500 p-2 rounded-lg shadow-lg shadow-emerald-500/20"><ShoppingCart size={20} className="text-white" /></div>
          <h1 className="text-xl font-black tracking-tighter">DistribuMaster</h1>
        </div>
        <nav className="p-4 space-y-1 flex-1 overflow-y-auto">
          {userRole !== 'delivery' && (
            <button onClick={() => setView('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${view === 'dashboard' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><LayoutDashboard size={20} /> Painel</button>
          )}
          {userRole === 'admin' && (
            <button onClick={() => setView('finance')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${view === 'finance' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><DollarSign size={20} /> Financeiro</button>
          )}
          <button onClick={() => setView('orders')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${['orders', 'order-detail'].includes(view) ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><Receipt size={20} /> Pedidos & Recibos</button>
          {userRole !== 'delivery' && (
            <>
              <button onClick={() => setView('inventory')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${view === 'inventory' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><ClipboardList size={20} /> Estoque</button>
              <button onClick={() => setView('products')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${['products', 'product-detail'].includes(view) ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><Package size={20} /> Catálogo</button>
              <button onClick={() => setView('customers')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${['customers', 'customer-detail'].includes(view) ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><Users size={20} /> Clientes</button>
            </>
          )}
        </nav>
        <div className="p-4 border-t border-slate-800 space-y-2">
          {userRole === 'admin' && (
            <button onClick={() => {setView('settings'); setTempSettings(settings);}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${view === 'settings' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><Settings size={20} /> Ajustes</button>
          )}
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-all"><LogOut size={20} /> Sair</button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto relative p-6 md:p-10">
        
        {/* Painel Geral */}
        {view === 'dashboard' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <header className="flex justify-between items-center">
              <div><h2 className="text-3xl font-black tracking-tight">Painel Executivo</h2><p className="text-slate-500">Dados consolidados da sua distribuidora</p></div>
              <button onClick={() => setView('create-order')} className="bg-slate-900 text-white px-8 py-3 rounded-2xl flex items-center gap-2 font-bold shadow-2xl hover:bg-black transition-all active:scale-95"><Plus size={20} /> Novo Pedido</button>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Receita Total</p><h3 className="text-2xl font-black">R$ {financeData.totalRevenue.toFixed(2)}</h3></div>
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Pedidos</p><h3 className="text-2xl font-black">{financeData.activeOrdersCount}</h3></div>
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Ticket Médio</p><h3 className="text-2xl font-black text-indigo-600">R$ {financeData.ticketMedio.toFixed(2)}</h3></div>
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Clientes</p><h3 className="text-2xl font-black">{customers.length}</h3></div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-50 flex justify-between items-center"><h3 className="font-bold text-slate-800">Pedidos Recentes</h3><button onClick={() => setView('orders')} className="text-xs font-bold text-emerald-600 hover:underline">Ver Todos</button></div>
              <div className="divide-y divide-slate-50">{orders.slice(0, 5).map(order => (
                <div key={order.id} className="p-4 flex justify-between items-center hover:bg-slate-50 cursor-pointer transition-colors" onClick={() => {setSelectedOrderId(order.id); setView('order-detail');}}>
                  <div className="flex items-center gap-4"><div className="bg-slate-100 p-2 rounded-xl text-slate-400"><Receipt size={18} /></div><div><p className="font-bold text-sm">#{order.orderNumber} - {customers.find(c => c.id === order.customerId)?.name}</p><p className="text-[10px] text-slate-400">{new Date(order.createdAt).toLocaleString()}</p></div></div>
                  <div className="text-right"><p className="font-black text-sm">R$ {order.total.toFixed(2)}</p><Badge status={order.status} /></div>
                </div>
              ))}</div>
            </div>
          </div>
        )}

        {/* Financeiro */}
        {view === 'finance' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <header><h2 className="text-3xl font-black tracking-tight">Inteligência Financeira</h2><p className="text-slate-500">Produtos que mais giram e geram receita</p></header>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <section className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2 mb-8"><div className="bg-amber-100 p-2 rounded-xl text-amber-600"><Award size={20} /></div><h3 className="text-lg font-bold">Mais Vendidos (Volume)</h3></div>
                <div className="space-y-6">{financeData.mostSold.map((item, idx) => (
                  <div key={item.id} className="space-y-2">
                    <div className="flex justify-between items-end"><p className="text-sm font-bold text-slate-700">{idx + 1}. {item.name}</p><p className="text-xs font-black text-slate-400">{item.quantity} un</p></div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-amber-500 rounded-full transition-all duration-500" style={{ width: `${(item.quantity / (financeData.mostSold[0]?.quantity || 1)) * 100}%` }}></div></div>
                  </div>
                ))}</div>
              </section>
              <section className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2 mb-8"><div className="bg-emerald-100 p-2 rounded-xl text-emerald-600"><TrendingUp size={20} /></div><h3 className="text-lg font-bold">Mais Lucrativos (Valor)</h3></div>
                <div className="space-y-6">{financeData.mostProfitable.map((item, idx) => (
                  <div key={item.id} className="space-y-2">
                    <div className="flex justify-between items-end"><p className="text-sm font-bold text-slate-700">{idx + 1}. {item.name}</p><p className="text-xs font-black text-emerald-600">R$ {item.revenue.toFixed(2)}</p></div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${(item.revenue / (financeData.mostProfitable[0]?.revenue || 1)) * 100}%` }}></div></div>
                  </div>
                ))}</div>
              </section>
            </div>
          </div>
        )}

        {/* Pedidos e Recibos */}
        {view === 'orders' && (
          <div className="space-y-6 animate-in fade-in duration-300">
             <header className="flex justify-between items-center">
              <div><h2 className="text-2xl font-black">Emissão de Recibos</h2><p className="text-slate-500">Selecione uma venda para emitir o comprovante</p></div>
              <div className="relative w-80"><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><input type="text" placeholder="Buscar por cliente ou pedido..." className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl outline-none shadow-sm focus:ring-2 focus:ring-emerald-500" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></div>
            </header>
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-100"><tr className="text-[10px] uppercase font-black text-slate-400 tracking-widest"><th className="p-5">Cód</th><th className="p-5">Cliente</th><th className="p-5">Valor</th><th className="p-5 text-center">Meio</th><th className="p-5">Status</th><th className="p-5 text-right">Ação</th></tr></thead>
                  <tbody className="divide-y divide-slate-50">{filteredOrders.map(order => (
                    <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-5 font-black text-emerald-600">#{order.orderNumber}</td>
                      <td className="p-5 font-bold">{customers.find(c => c.id === order.customerId)?.name}</td>
                      <td className="p-5 font-black font-mono">R$ {order.total.toFixed(2)}</td>
                      <td className="p-5 text-center"><span className="text-[9px] font-black bg-slate-200 px-2 py-1 rounded uppercase">{order.paymentMethod}</span></td>
                      <td className="p-5">
                        <select
                          className={`text-xs font-semibold rounded-full px-2 py-1 outline-none cursor-pointer border ${STATUS_COLORS[order.status]}`}
                          value={order.status}
                          onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value as OrderStatus)}
                        >
                          {Object.values(OrderStatus).map(status => {
                            if (userRole === 'delivery' && status !== OrderStatus.DELIVERED && status !== order.status) return null;
                            if (userRole === 'cashier' && status === OrderStatus.DELIVERED && status !== order.status) return null;
                            return (
                              <option key={status} value={status} className="bg-white text-slate-900">{status}</option>
                            );
                          })}
                        </select>
                      </td>
                      <td className="p-5 text-right"><button onClick={() => {setSelectedOrderId(order.id); setView('order-detail');}} className="bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ml-auto hover:bg-black active:scale-95"><Receipt size={14} /> Detalhes / Recibo</button></td>
                    </tr>
                  ))}</tbody>
               </table>
            </div>
          </div>
        )}

        {/* Detalhe do Pedido / Recibo Profissional */}
        {view === 'order-detail' && selectedOrder && (
          <div className="max-w-4xl mx-auto space-y-8 animate-in zoom-in-95 duration-300">
            <header className="flex justify-between items-center no-print flex-wrap gap-4">
               <button onClick={() => setView('orders')} className="p-2 hover:bg-white rounded-full transition-colors flex items-center gap-2 font-bold"><ArrowLeft /> Voltar</button>
               <div className="flex gap-2">
                 <button onClick={handlePrintDirect} className="bg-slate-900 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-xl hover:bg-black active:scale-95"><Printer size={18} /> Imprimir</button>
                 <button onClick={() => handleDownloadPDF(selectedOrder)} className="bg-white border border-slate-200 px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-slate-50 active:scale-95"><FileDown size={18} /> PDF</button>
               </div>
            </header>
            <div className="bg-white p-12 shadow-2xl rounded-[3rem] border border-slate-100 printable-area">
               <div ref={receiptRef}>
                  <div className="flex justify-between items-start border-b-2 border-slate-900 pb-8 mb-10">
                    <div><h1 className="text-3xl font-black uppercase tracking-tighter">{settings.name}</h1><p className="text-sm text-slate-500 mt-1 max-w-sm">{settings.address}</p><p className="text-sm font-bold mt-2">Fone: {settings.phone} | {settings.document}</p></div>
                    <div className="text-right"><div className="bg-slate-900 text-white p-3 rounded-2xl inline-block mb-3"><p className="text-[10px] font-black uppercase tracking-widest opacity-60">Recibo de Venda</p><p className="text-2xl font-black">Nº {selectedOrder.orderNumber}</p></div><p className="text-xs text-slate-400 font-bold">{new Date(selectedOrder.createdAt).toLocaleString('pt-BR')}</p></div>
                  </div>
                  <div className="grid grid-cols-2 gap-10 mb-10">
                    <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100"><p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Destinatário</p><p className="text-lg font-black">{selectedOrderCustomer?.name}</p><p className="text-sm text-slate-500">{selectedOrderCustomer?.address || 'Sem endereço'}</p></div>
                    <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100"><p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Pagamento</p><p className="text-2xl font-black text-emerald-600">{selectedOrder.paymentMethod}</p><p className="mt-2 text-xs italic text-slate-400">{selectedOrder.notes || 'Sem observações.'}</p></div>
                  </div>
                  <table className="w-full text-left mb-10">
                    <thead className="border-b-2 border-slate-900 font-black text-[10px] uppercase text-slate-400 tracking-widest"><tr><th className="py-4">Produto</th><th className="py-4 text-center">Qtd</th><th className="py-4 text-right">Unitário</th><th className="py-4 text-right">Total</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">{selectedOrder.items.map((item, i) => (<tr key={i} className="text-sm font-medium"><td className="py-5 font-bold">{item.name}</td><td className="py-5 text-center">{item.quantity}</td><td className="py-5 text-right font-mono text-slate-500">R$ {item.price.toFixed(2)}</td><td className="py-5 text-right font-black">R$ {item.total.toFixed(2)}</td></tr>))}</tbody>
                  </table>
                  <div className="flex justify-end mb-16"><div className="w-80 space-y-3"><div className="flex justify-between text-slate-400 font-bold"><span>Subtotal</span><span className="font-mono">R$ {selectedOrder.subtotal.toFixed(2)}</span></div><div className="flex justify-between text-rose-500 font-bold"><span>Descontos</span><span className="font-mono">-R$ {selectedOrder.discount.toFixed(2)}</span></div><div className="flex justify-between pt-4 border-t border-slate-900"><span className="text-2xl font-black">TOTAL</span><span className="text-3xl font-black text-emerald-600 font-mono tracking-tighter">R$ {selectedOrder.total.toFixed(2)}</span></div></div></div>
                  <div className="border-t-2 border-dashed border-slate-200 pt-10 text-center"><div className="flex justify-around mb-12"><div className="w-64 border-t border-slate-300 pt-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Assinatura Recebedor</div><div className="w-64 border-t border-slate-300 pt-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Assinatura Distribuidora</div></div><p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Este documento é um comprovante de entrega para controle interno</p></div>
               </div>
            </div>
          </div>
        )}

        {/* Clientes */}
        {view === 'customers' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <header className="flex justify-between items-center">
              <div><h2 className="text-3xl font-black tracking-tight">Base de Clientes</h2><p className="text-slate-500">Gestão de parceiros comerciais</p></div>
              <button onClick={() => setIsCustomerModalOpen(true)} className="bg-emerald-600 text-white px-6 py-3 rounded-2xl flex items-center gap-2 font-bold shadow-xl shadow-emerald-600/20 active:scale-95 transition-all"><Plus size={20} /> Novo Cliente</button>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">{customers.map(c => (
              <div key={c.id} onClick={() => {setSelectedCustomerId(c.id); setView('customer-detail');}} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group">
                <div className="flex justify-between items-start mb-4"><div className="bg-emerald-50 p-2 rounded-xl text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors"><User size={24} /></div><ChevronRight size={18} className="text-slate-300" /></div>
                <h3 className="font-bold text-slate-800 text-lg mb-1">{c.name}</h3><p className="text-sm text-slate-400 font-medium mb-3">{c.phone}</p><div className="pt-3 border-t border-slate-50 text-xs text-slate-400 truncate">{c.address || 'Sem endereço'}</div>
              </div>
            ))}</div>
            {customers.length === 0 && <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200"><p className="text-slate-400 font-medium italic">Nenhum cliente cadastrado.</p></div>}
          </div>
        )}

        {/* Detalhe do Cliente */}
        {view === 'customer-detail' && currentCustomer && (
          <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
            <header className="flex items-center gap-4"><button onClick={() => setView('customers')} className="p-2 hover:bg-white rounded-full transition-colors"><ArrowLeft /></button><div><h2 className="text-3xl font-black tracking-tight">{currentCustomer.name}</h2><p className="text-slate-500">Ficha cadastral completa</p></div></header>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-1 bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-6">
                <div><label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Telefone / WhatsApp</label><p className="text-lg font-bold">{currentCustomer.phone}</p></div>
                <div><label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Documento (CPF/CNPJ)</label><p className="text-lg font-bold">{currentCustomer.document || 'Não informado'}</p></div>
                <div><label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Endereço de Entrega</label><p className="font-medium text-slate-600 leading-relaxed">{currentCustomer.address || 'Não informado'}</p></div>
              </div>
              <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-100 shadow-sm"><h3 className="font-bold text-lg mb-6 flex items-center gap-2"><History size={20} className="text-emerald-600" /> Histórico de Compras</h3>
                <div className="space-y-4">{orders.filter(o => o.customerId === currentCustomer.id).slice(0, 10).map(order => (
                  <div key={order.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-colors cursor-pointer" onClick={() => {setSelectedOrderId(order.id); setView('order-detail');}}>
                    <div className="flex items-center gap-3"><div className="font-black text-emerald-600">#{order.orderNumber}</div><div className="text-xs text-slate-400 font-bold">{new Date(order.createdAt).toLocaleDateString()}</div></div>
                    <div className="text-right font-black">R$ {order.total.toFixed(2)}</div>
                  </div>
                ))}</div>
                {orders.filter(o => o.customerId === currentCustomer.id).length === 0 && <p className="text-center py-10 text-slate-400 italic">Cliente ainda não realizou pedidos.</p>}
              </div>
            </div>
          </div>
        )}

        {/* Catálogo de Produtos */}
        {view === 'products' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <header className="flex justify-between items-center">
              <div><h2 className="text-3xl font-black tracking-tight">Catálogo de Vendas</h2><p className="text-slate-500">Tabela de preços e produtos ativos</p></div>
              <button onClick={() => setIsProductModalOpen(true)} className="bg-emerald-600 text-white px-6 py-3 rounded-2xl flex items-center gap-2 font-bold shadow-xl shadow-emerald-600/20 active:scale-95 transition-all"><Plus size={20} /> Novo SKU</button>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">{products.map(p => (
              <div key={p.id} onClick={() => {setSelectedProductId(p.id); setView('product-detail');}} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group">
                <div className="flex justify-between items-start mb-4"><div className="bg-slate-100 p-2 rounded-xl text-slate-400 group-hover:bg-emerald-600 group-hover:text-white transition-colors"><Package size={22} /></div><div className="text-right"><p className="text-[10px] font-black uppercase text-slate-400 mb-1">Preço</p><p className="font-black text-lg text-emerald-600 font-mono">R$ {p.price.toFixed(2)}</p></div></div>
                <h3 className="font-bold text-slate-800 mb-1 group-hover:text-emerald-600 transition-colors">{p.name}</h3><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{p.sku}</p>
              </div>
            ))}</div>
            {products.length === 0 && <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200"><p className="text-slate-400 font-medium italic">Catálogo vazio.</p></div>}
          </div>
        )}

        {/* Estoque */}
        {view === 'inventory' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <header><h2 className="text-3xl font-black tracking-tight">Gestão de Estoque</h2><p className="text-slate-500">Controle de entradas e saídas físicas</p></header>
            <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-100"><tr className="text-[10px] uppercase font-black text-slate-400 tracking-widest"><th className="p-6">Código / SKU</th><th className="p-6">Produto</th><th className="p-6">Saldo Atual</th><th className="p-6 text-right">Ação</th></tr></thead>
                  <tbody className="divide-y divide-slate-50">{products.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-6 font-mono text-xs font-bold text-slate-400">{p.sku}</td>
                      <td className="p-6 font-black text-slate-800">{p.name}</td>
                      <td className="p-6"><span className={`px-4 py-1.5 rounded-full font-black text-sm ${p.stock <= 10 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'}`}>{p.stock} <span className="text-[10px] opacity-60 ml-1">{p.unit}</span></span></td>
                      <td className="p-6 text-right"><button onClick={() => {setSelectedProductId(p.id); setView('product-detail');}} className="text-xs font-black text-emerald-600 hover:bg-emerald-50 px-4 py-2 rounded-xl transition-all flex items-center gap-2 ml-auto"><TrendingUp size={14} /> Reabastecer / Ajustar</button></td>
                    </tr>
                  ))}</tbody>
               </table>
            </div>
          </div>
        )}

        {/* Detalhe do Produto e Ajuste de Estoque */}
        {view === 'product-detail' && selectedProduct && (
          <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
            <header className="flex items-center gap-4"><button onClick={() => setView('products')} className="p-2 hover:bg-white rounded-full transition-colors"><ArrowLeft /></button><div><h2 className="text-3xl font-black tracking-tight">{selectedProduct.name}</h2><p className="text-slate-500">Detalhes técnicos e movimentações</p></div></header>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-8">
                <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm grid grid-cols-3 gap-6">
                   <div className="text-center p-4 bg-slate-50 rounded-2xl"><p className="text-[10px] font-black uppercase text-slate-400 mb-2">Saldo em Estoque</p><h4 className="text-3xl font-black">{selectedProduct.stock}</h4></div>
                   <div className="text-center p-4 bg-emerald-50 rounded-2xl"><p className="text-[10px] font-black uppercase text-emerald-400 mb-2">Preço de Venda</p><h4 className="text-3xl font-black text-emerald-600 font-mono">R${selectedProduct.price.toFixed(2)}</h4></div>
                   <div className="text-center p-4 bg-indigo-50 rounded-2xl"><p className="text-[10px] font-black uppercase text-indigo-400 mb-2">Entradas Totais</p><h4 className="text-3xl font-black text-indigo-700">{selectedProduct.movements?.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0) || 0}</h4></div>
                </div>
                <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm"><h3 className="font-bold text-lg mb-6 flex items-center gap-2"><History size={20} className="text-slate-400" /> Histórico Logístico</h3>
                  <div className="space-y-3">{selectedProduct.movements?.map(m => (
                    <div key={m.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <div className="flex items-center gap-3"><div className={`p-2 rounded-xl ${m.type === 'IN' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>{m.type === 'IN' ? <ArrowUpRight size={18}/> : <ArrowDownRight size={18}/>}</div><div><p className="font-bold text-xs">{m.reason}</p><p className="text-[10px] text-slate-400">{new Date(m.date).toLocaleString()}</p></div></div>
                      <div className={`font-black ${m.type === 'IN' ? 'text-emerald-600' : 'text-rose-600'}`}>{m.type === 'IN' ? '+' : '-'}{m.quantity}</div>
                    </div>
                  ))}</div>
                </div>
              </div>
              <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-2xl space-y-6">
                <h3 className="font-black flex items-center gap-2 text-emerald-400 uppercase tracking-widest text-sm">Movimentação Manual</h3>
                <div><label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 block">Quantidade</label><input type="number" value={adjustmentQty || ''} onChange={e => setAdjustmentQty(Number(e.target.value))} className="w-full bg-slate-800 border-none rounded-2xl p-4 text-white font-black text-3xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="0" /></div>
                <div><label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 block">Motivo do Ajuste</label><input type="text" value={adjustmentReason} onChange={e => setAdjustmentReason(e.target.value)} className="w-full bg-slate-800 border-none rounded-2xl p-4 text-white outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Ex: Inventário, Quebra..." /></div>
                <div className="grid grid-cols-2 gap-4 pt-4">
                  <button onClick={() => handleStockAdjustment('IN')} className="bg-emerald-600 hover:bg-emerald-500 py-4 rounded-2xl font-bold flex flex-col items-center shadow-lg active:scale-95 transition-all"><ArrowUpRight size={20}/> Entrada</button>
                  <button onClick={() => handleStockAdjustment('OUT')} className="bg-rose-600 hover:bg-rose-500 py-4 rounded-2xl font-bold flex flex-col items-center shadow-lg active:scale-95 transition-all"><ArrowDownRight size={20}/> Saída</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Configurações */}
        {view === 'settings' && (
          <div className="max-w-2xl mx-auto space-y-8 animate-in slide-in-from-bottom-4">
            <header className="flex justify-between items-center">
              <div><h2 className="text-3xl font-black tracking-tight">Configurações</h2><p className="text-slate-500">Identidade visual da empresa nos recibos</p></div>
              <button onClick={handleSaveSettings} className="bg-emerald-600 text-white px-8 py-3 rounded-2xl flex items-center gap-2 font-bold shadow-xl hover:bg-emerald-700 transition-all active:scale-95"><Save size={20} /> Salvar Ajustes</button>
            </header>
            <div className="bg-white p-10 rounded-3xl border border-slate-100 shadow-sm space-y-6">
              <h3 className="text-xl font-black tracking-tight mb-4">Informações da Empresa</h3>
              <div className="space-y-4">
                <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Razão Social / Nome Fantasia</label><input type="text" value={tempSettings.name} onChange={e => setTempSettings({...tempSettings, name: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-bold" /></div>
                <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Documento (CNPJ/CPF)</label><input type="text" value={tempSettings.document} onChange={e => setTempSettings({...tempSettings, document: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-mono" /></div>
                <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Telefone SAC</label><input type="text" value={tempSettings.phone} onChange={e => setTempSettings({...tempSettings, phone: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-bold" /></div>
                <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Endereço Completo</label><textarea rows={3} value={tempSettings.address} onChange={e => setTempSettings({...tempSettings, address: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 resize-none font-medium" /></div>
              </div>
            </div>
            <div className="bg-white p-10 rounded-3xl border border-slate-100 shadow-sm space-y-6">
              <h3 className="text-xl font-black tracking-tight mb-4 text-rose-600">Segurança</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Senha do Administrador</label>
                  <input type="password" value={tempAdminPassword} onChange={e => setTempAdminPassword(e.target.value)} placeholder="Nova senha (min. 6 caracteres)" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-rose-500 font-bold" />
                  <p className="text-xs text-slate-500 mt-2">Esta senha é exigida para acessar o painel de administrador e fazer ajustes no sistema.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Novo Pedido (Simplificado para B2B) */}
        {view === 'create-order' && (
          <div className="space-y-8 animate-in fade-in duration-300">
            <header className="flex items-center gap-4"><button onClick={() => setView('dashboard')} className="p-2 hover:bg-white rounded-full transition-colors"><ArrowLeft /></button><h2 className="text-2xl font-black">Lançar Nova Venda</h2></header>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
               <div className="lg:col-span-2 space-y-6">
                  <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><h3 className="font-bold mb-4">1. Identificar Cliente</h3><select value={newOrderCustomer} onChange={e => setNewOrderCustomer(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-bold transition-all"><option value="">Clique para selecionar um parceiro...</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                  <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><h3 className="font-bold mb-4">2. Selecionar Itens</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-2 scrollbar-thin">
                      {products.map(p => (
                        <div key={p.id} onClick={() => {
                          if(p.stock <= 0) return alert("Sem estoque disponível!");
                          const existing = newOrderItems.find(i => i.productId === p.id);
                          if(existing) {
                             setNewOrderItems(newOrderItems.map(i => i.productId === p.id ? { ...i, quantity: i.quantity + 1, total: (i.quantity+1)*i.price } : i));
                          } else {
                             setNewOrderItems([...newOrderItems, { productId: p.id, name: p.name, quantity: 1, price: p.price, total: p.price }]);
                          }
                        }} className={`p-4 border border-slate-100 rounded-2xl cursor-pointer hover:bg-emerald-50 transition-all flex justify-between items-center group active:scale-95 ${p.stock <= 0 ? 'opacity-40 grayscale pointer-events-none' : ''}`}>
                          <div><p className="font-black text-sm text-slate-700">{p.name}</p><p className="text-xs text-emerald-600 font-bold">R$ {p.price.toFixed(2)}</p></div>
                          <Plus size={18} className="text-slate-300 group-hover:text-emerald-600" />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><h3 className="font-bold mb-4">3. Forma de Pagamento</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {Object.values(PaymentMethod).map(m => (<button key={m} onClick={() => setNewOrderPayment(m)} className={`p-4 rounded-2xl font-black text-xs uppercase border-2 transition-all ${newOrderPayment === m ? 'border-emerald-600 bg-emerald-50 text-emerald-700 shadow-lg' : 'border-slate-100 text-slate-400'}`}>{m}</button>))}
                    </div>
                  </div>
               </div>
               <div className="bg-white p-8 rounded-[2.5rem] border border-emerald-100 shadow-2xl h-fit sticky top-10">
                  <h3 className="font-black text-slate-800 text-sm uppercase tracking-widest mb-6">Resumo do Carrinho</h3>
                  <div className="space-y-4 mb-8 max-h-80 overflow-y-auto scrollbar-thin">
                    {newOrderItems.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center p-3 bg-slate-50 rounded-2xl border border-slate-100">
                         <div className="flex-1 min-w-0 pr-4"><p className="text-xs font-bold truncate text-slate-800">{item.name}</p><p className="text-[10px] text-slate-400 font-black">R$ {item.price.toFixed(2)}</p></div>
                         <div className="flex items-center gap-2"><button onClick={() => setNewOrderItems(newOrderItems.map(i => i.productId === item.productId ? { ...i, quantity: Math.max(0, i.quantity - 1), total: Math.max(0, i.quantity-1)*i.price } : i).filter(i => i.quantity > 0))} className="p-1 hover:bg-slate-200 rounded-lg"><Minus size={14} /></button><span className="text-xs font-black w-4 text-center">{item.quantity}</span><button onClick={() => setNewOrderItems(newOrderItems.map(i => i.productId === item.productId ? { ...i, quantity: i.quantity + 1, total: (i.quantity+1)*i.price } : i))} className="p-1 hover:bg-slate-200 rounded-lg"><Plus size={14} /></button></div>
                         <div className="font-black text-xs text-slate-900 ml-4">R${item.total.toFixed(2)}</div>
                      </div>
                    ))}
                    {newOrderItems.length === 0 && <p className="text-center py-10 text-slate-300 italic text-xs">Venda vazia</p>}
                  </div>
                  <div className="border-t border-slate-100 pt-6 space-y-4">
                     <div className="flex justify-between items-center"><span className="text-2xl font-black text-slate-900">Total</span><span className="text-3xl font-black text-emerald-600 font-mono tracking-tighter">R$ {newOrderItems.reduce((acc, i) => acc + i.total, 0).toFixed(2)}</span></div>
                     <button onClick={handleSaveOrder} disabled={!newOrderCustomer || !newOrderPayment || newOrderItems.length === 0} className="w-full bg-emerald-600 text-white font-black py-5 rounded-[1.5rem] shadow-xl shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-30 disabled:grayscale transition-all uppercase tracking-widest text-sm active:scale-95">Gerar Pedido</button>
                  </div>
               </div>
            </div>
          </div>
        )}

      </main>

      {/* Modais de Cadastro Rápido */}
      <Modal isOpen={isCustomerModalOpen} onClose={() => setIsCustomerModalOpen(false)} title="Novo Cliente">
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          <input required placeholder="Nome / Razão Social" value={tempCustomer.name || ''} onChange={e => setTempCustomer({...tempCustomer, name: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-bold" />
          <input required placeholder="WhatsApp" value={tempCustomer.phone || ''} onChange={e => setTempCustomer({...tempCustomer, phone: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-bold" />
          <input placeholder="Endereço" value={tempCustomer.address || ''} onChange={e => setTempCustomer({...tempCustomer, address: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500" />
          <button type="submit" className="w-full bg-emerald-600 text-white font-black py-4 rounded-2xl hover:bg-emerald-700 shadow-lg uppercase tracking-widest text-xs">Salvar Parceiro</button>
        </form>
      </Modal>

      <Modal isOpen={isProductModalOpen} onClose={() => setIsProductModalOpen(false)} title="Novo SKU">
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <input required placeholder="Nome Comercial do Produto" value={tempProduct.name || ''} onChange={e => setTempProduct({...tempProduct, name: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-bold" />
          <div className="grid grid-cols-2 gap-4">
            <input required placeholder="Preço (R$)" type="number" step="0.01" value={tempProduct.price || ''} onChange={e => setTempProduct({...tempProduct, price: Number(e.target.value)})} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none" />
            <input placeholder="Estoque Inic." type="number" value={tempProduct.stock || ''} onChange={e => setTempProduct({...tempProduct, stock: Number(e.target.value)})} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none" />
          </div>
          <button type="submit" className="w-full bg-emerald-600 text-white font-black py-4 rounded-2xl hover:bg-emerald-700 shadow-lg uppercase tracking-widest text-xs">Cadastrar Produto</button>
        </form>
      </Modal>

    </div>
  );
};

export default App;

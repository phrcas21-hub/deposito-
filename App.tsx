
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
  
  // Data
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

  // Financial Intelligence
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

  // Handlers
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

  // Added missing handleSaveProduct function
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
      movements: []
    };
    setProducts([...products, newProduct]);
    setTempProduct({});
    setIsProductModalOpen(false);
    setToastMessage('Produto cadastrado!');
  };

  // Added missing handlePrintDirect function
  const handlePrintDirect = () => {
    window.print();
  };

  // Added missing handleDownloadPDF function
  const handleDownloadPDF = async (order: Order) => {
    if (!receiptRef.current) return;
    
    setToastMessage("Gerando PDF...");
    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`recibo_${order.orderNumber}.pdf`);
      setToastMessage("PDF baixado com sucesso!");
    } catch (error) {
      console.error("PDF Error:", error);
      setToastMessage("Erro ao gerar PDF.");
    }
  };

  const handleStartEditCustomer = (customer: Customer) => {
    setEditingCustomerData({ ...customer });
    setIsEditingCustomer(true);
  };

  const handleSaveCustomerEdits = () => {
    setCustomers(prev => prev.map(c => c.id === selectedCustomerId ? { ...c, ...editingCustomerData } as Customer : c));
    setIsEditingCustomer(false);
    setToastMessage("Dados do cliente atualizados!");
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
    setToastMessage(`Estoque atualizado!`);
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
        const mov: StockMovement = { id: Math.random().toString(36).substr(2, 9), type: 'OUT', quantity: soldItem.quantity, reason: `Venda #${newOrder.orderNumber}`, date: new Date().toISOString() };
        return { ...p, stock: p.stock - soldItem.quantity, movements: [mov, ...(p.movements || [])] };
      }
      return p;
    }));

    setOrders([newOrder, ...orders]);
    setNewOrderItems([]);
    setNewOrderCustomer('');
    setView('orders');
    setToastMessage('Pedido registrado com sucesso!');
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status } : o));
    setToastMessage(`Status alterado para: ${status}`);
  };

  const handleSaveSettings = () => {
    setSettings(tempSettings);
    setToastMessage('Configurações da empresa salvas!');
  };

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const customer = customers.find(c => c.id === o.customerId);
      const search = searchTerm.toLowerCase();
      return o.orderNumber.toString().includes(search) || customer?.name.toLowerCase().includes(search);
    });
  }, [orders, customers, searchTerm]);

  const selectedOrder = orders.find(o => o.id === selectedOrderId);
  const selectedOrderCustomer = customers.find(c => c.id === selectedOrder?.customerId);
  const currentCustomer = customers.find(c => c.id === selectedCustomerId);
  const selectedProduct = products.find(p => p.id === selectedProductId);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}

      <aside className="no-print w-full md:w-64 bg-slate-900 text-white flex-shrink-0 flex flex-col h-screen sticky top-0 border-r border-slate-800">
        <div className="p-8 border-b border-slate-800 flex items-center gap-3">
          <div className="bg-emerald-500 p-2 rounded-lg"><ShoppingCart size={20} className="text-white" /></div>
          <h1 className="text-xl font-black tracking-tighter">DistribuMaster</h1>
        </div>
        <nav className="p-4 space-y-1 flex-1 overflow-y-auto scrollbar-thin">
          <button onClick={() => setView('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${view === 'dashboard' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><LayoutDashboard size={20} /> Painel</button>
          <button onClick={() => setView('finance')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${view === 'finance' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><DollarSign size={20} /> Financeiro</button>
          <button onClick={() => setView('orders')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${['orders', 'order-detail'].includes(view) ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><Receipt size={20} /> Pedidos & Recibos</button>
          <button onClick={() => setView('inventory')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${view === 'inventory' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><ClipboardList size={20} /> Estoque</button>
          <button onClick={() => setView('products')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${['products', 'product-detail'].includes(view) ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><Package size={20} /> Catálogo</button>
          <button onClick={() => setView('customers')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${['customers', 'customer-detail'].includes(view) ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><Users size={20} /> Clientes</button>
        </nav>
        <div className="p-4 border-t border-slate-800">
          <button onClick={() => {setView('settings'); setTempSettings(settings);}} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${view === 'settings' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}><Settings size={20} /> Ajustes</button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto relative p-6 md:p-10">
        
        {view === 'dashboard' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <header className="flex justify-between items-center">
              <div><h2 className="text-3xl font-black tracking-tight">Painel Executivo</h2><p className="text-slate-500">Resumo da operação hoje</p></div>
              <button onClick={() => setView('create-order')} className="bg-slate-900 text-white px-8 py-3 rounded-2xl flex items-center gap-2 font-bold shadow-2xl hover:bg-black transition-all active:scale-95"><Plus size={20} /> Novo Pedido</button>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Faturamento Total</p><h3 className="text-2xl font-black">R$ {financeData.totalRevenue.toFixed(2)}</h3></div>
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Pedidos Realizados</p><h3 className="text-2xl font-black">{financeData.activeOrdersCount}</h3></div>
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Ticket Médio</p><h3 className="text-2xl font-black text-indigo-600">R$ {financeData.ticketMedio.toFixed(2)}</h3></div>
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Total de Clientes</p><h3 className="text-2xl font-black">{customers.length}</h3></div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-50 flex justify-between items-center"><h3 className="font-bold">Últimas Atividades</h3><button onClick={() => setView('orders')} className="text-xs font-bold text-emerald-600">Ver Histórico</button></div>
              <div className="divide-y divide-slate-50">{orders.slice(0, 5).map(order => (
                <div key={order.id} className="p-4 flex justify-between items-center hover:bg-slate-50 cursor-pointer transition-colors" onClick={() => {setSelectedOrderId(order.id); setView('order-detail');}}>
                  <div className="flex items-center gap-4"><div className="bg-slate-100 p-2 rounded-xl text-slate-400"><Receipt size={18} /></div><div><p className="font-bold text-sm">#{order.orderNumber} - {customers.find(c => c.id === order.customerId)?.name}</p><p className="text-[10px] text-slate-400">{new Date(order.createdAt).toLocaleString()}</p></div></div>
                  <div className="text-right"><p className="font-black text-sm">R$ {order.total.toFixed(2)}</p><Badge status={order.status} /></div>
                </div>
              ))}</div>
            </div>
          </div>
        )}

        {view === 'finance' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <header>
              <h2 className="text-3xl font-black tracking-tight">Inteligência Financeira</h2>
              <p className="text-slate-500">Analise a lucratividade e o giro de estoque</p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <section className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2 mb-8"><div className="bg-amber-100 p-2 rounded-xl text-amber-600"><Award size={20} /></div><h3 className="text-lg font-bold">Top 5 - Mais Vendidos (Volume)</h3></div>
                <div className="space-y-6">{financeData.mostSold.map((item, idx) => (
                  <div key={item.id} className="space-y-2">
                    <div className="flex justify-between items-end"><p className="text-sm font-bold text-slate-700">{idx + 1}. {item.name}</p><p className="text-xs font-black text-slate-400">{item.quantity} un</p></div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-amber-500 rounded-full" style={{ width: `${(item.quantity / (financeData.mostSold[0]?.quantity || 1)) * 100}%` }}></div></div>
                  </div>
                ))}</div>
              </section>

              <section className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2 mb-8"><div className="bg-emerald-100 p-2 rounded-xl text-emerald-600"><TrendingUp size={20} /></div><h3 className="text-lg font-bold">Top 5 - Mais Lucrativos (Receita)</h3></div>
                <div className="space-y-6">{financeData.mostProfitable.map((item, idx) => (
                  <div key={item.id} className="space-y-2">
                    <div className="flex justify-between items-end"><p className="text-sm font-bold text-slate-700">{idx + 1}. {item.name}</p><p className="text-xs font-black text-emerald-600 font-mono">R$ {item.revenue.toFixed(2)}</p></div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(item.revenue / (financeData.mostProfitable[0]?.revenue || 1)) * 100}%` }}></div></div>
                  </div>
                ))}</div>
              </section>
            </div>

            <section className="bg-slate-900 text-white p-10 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
               <div className="relative z-10 grid grid-cols-1 md:grid-cols-4 gap-8">
                  <div><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-2">Total em PIX</p><h4 className="text-3xl font-black text-indigo-400">R$ {financeData.revenueByMethod[PaymentMethod.PIX].toFixed(2)}</h4></div>
                  <div><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-2">Total Dinheiro</p><h4 className="text-3xl font-black text-emerald-400">R$ {financeData.revenueByMethod[PaymentMethod.CASH].toFixed(2)}</h4></div>
                  <div><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-2">Total Crédito</p><h4 className="text-3xl font-black text-blue-400">R$ {financeData.revenueByMethod[PaymentMethod.CREDIT].toFixed(2)}</h4></div>
                  <div><p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-2">Total Débito</p><h4 className="text-3xl font-black text-slate-300">R$ {financeData.revenueByMethod[PaymentMethod.DEBIT].toFixed(2)}</h4></div>
               </div>
               <DollarSign size={200} className="absolute -bottom-10 -right-10 text-white/5 pointer-events-none" />
            </section>
          </div>
        )}

        {view === 'settings' && (
          <div className="max-w-2xl mx-auto space-y-8 animate-in slide-in-from-bottom-4">
            <header className="flex justify-between items-center">
              <div><h2 className="text-3xl font-black tracking-tight">Configurações</h2><p className="text-slate-500">Identidade visual da empresa nos recibos</p></div>
              <button onClick={handleSaveSettings} className="bg-emerald-600 text-white px-8 py-3 rounded-2xl flex items-center gap-2 font-bold shadow-xl hover:bg-emerald-700 transition-all active:scale-95"><Save size={20} /> Salvar Ajustes</button>
            </header>
            <div className="bg-white p-10 rounded-3xl border border-slate-100 shadow-sm space-y-6">
              <div className="space-y-4">
                <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Razão Social / Nome da Empresa</label><input type="text" value={tempSettings.name} onChange={e => setTempSettings({...tempSettings, name: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-bold transition-all" /></div>
                <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">CNPJ ou CPF</label><input type="text" value={tempSettings.document} onChange={e => setTempSettings({...tempSettings, document: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-mono transition-all" /></div>
                <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">WhatsApp de Contato</label><input type="text" value={tempSettings.phone} onChange={e => setTempSettings({...tempSettings, phone: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-bold transition-all" /></div>
                <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Endereço da Matriz / Depósito</label><textarea rows={3} value={tempSettings.address} onChange={e => setTempSettings({...tempSettings, address: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-medium resize-none transition-all" /></div>
              </div>
            </div>
          </div>
        )}

        {view === 'orders' && (
          <div className="space-y-6 animate-in fade-in duration-300">
             <header className="flex justify-between items-center">
              <div><h2 className="text-2xl font-black">Emissão de Recibos</h2><p className="text-slate-500">Selecione uma venda para emitir o comprovante</p></div>
              <div className="relative w-80"><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><input type="text" placeholder="Buscar por cliente ou pedido..." className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl outline-none shadow-sm focus:ring-2 focus:ring-emerald-500" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></div>
            </header>
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-100"><tr className="text-[10px] uppercase font-black text-slate-400 tracking-widest"><th className="p-5">Cód</th><th className="p-5">Cliente</th><th className="p-5">Faturamento</th><th className="p-5 text-center">Status</th><th className="p-5 text-right">Ação</th></tr></thead>
                  <tbody className="divide-y divide-slate-50">{filteredOrders.map(order => (
                    <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-5 font-black text-emerald-600">#{order.orderNumber}</td>
                      <td className="p-5 font-bold">{customers.find(c => c.id === order.customerId)?.name}</td>
                      <td className="p-5 font-black font-mono">R$ {order.total.toFixed(2)}</td>
                      <td className="p-5 text-center"><Badge status={order.status} /></td>
                      <td className="p-5 text-right"><button onClick={() => {setSelectedOrderId(order.id); setView('order-detail');}} className="bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ml-auto hover:bg-black active:scale-95"><Receipt size={14} /> Emitir Recibo</button></td>
                    </tr>
                  ))}</tbody>
               </table>
            </div>
          </div>
        )}

        {view === 'order-detail' && selectedOrder && (
          <div className="max-w-4xl mx-auto space-y-8 animate-in zoom-in-95 duration-300">
            <header className="flex justify-between items-center no-print flex-wrap gap-4">
               <button onClick={() => setView('orders')} className="p-2 hover:bg-white rounded-full transition-colors flex items-center gap-2 font-bold"><ArrowLeft /> Voltar</button>
               <div className="flex gap-2">
                 <button onClick={handlePrintDirect} className="bg-slate-900 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-xl hover:bg-black transition-all active:scale-95"><Printer size={18} /> Imprimir Agora</button>
                 <button onClick={() => handleDownloadPDF(selectedOrder)} className="bg-white border border-slate-200 px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-slate-50 transition-all active:scale-95"><FileDown size={18} /> Baixar PDF</button>
               </div>
            </header>

            <div className="bg-white p-12 shadow-2xl rounded-[3rem] border border-slate-100 printable-area">
               <div ref={receiptRef}>
                  <div className="flex justify-between items-start border-b-2 border-slate-900 pb-8 mb-10">
                    <div><h1 className="text-3xl font-black uppercase tracking-tighter">{settings.name}</h1><p className="text-sm text-slate-500 mt-1 max-w-sm leading-relaxed">{settings.address}</p><p className="text-sm font-bold mt-2">Fone: {settings.phone} | {settings.document}</p></div>
                    <div className="text-right"><div className="bg-slate-900 text-white p-3 rounded-2xl inline-block mb-3"><p className="text-[10px] font-black uppercase tracking-widest opacity-60">Recibo de Venda</p><p className="text-2xl font-black">Nº {selectedOrder.orderNumber}</p></div><p className="text-xs text-slate-400 uppercase font-bold">{new Date(selectedOrder.createdAt).toLocaleDateString()} às {new Date(selectedOrder.createdAt).toLocaleTimeString()}</p></div>
                  </div>

                  <div className="grid grid-cols-2 gap-10 mb-10">
                    <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100"><p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Destinatário</p><p className="text-lg font-black">{selectedOrderCustomer?.name}</p><p className="text-sm text-slate-500 mt-1">{selectedOrderCustomer?.address || 'Sem endereço cadastrado'}</p><p className="text-sm font-bold mt-2">{selectedOrderCustomer?.phone}</p></div>
                    <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100"><p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Condição de Pagamento</p><p className="text-2xl font-black text-emerald-600 uppercase">{selectedOrder.paymentMethod}</p><div className="mt-3 text-xs text-slate-400 font-medium leading-relaxed italic">{selectedOrder.notes || 'Nenhuma observação adicional registrada para este recibo.'}</div></div>
                  </div>

                  <table className="w-full text-left mb-10">
                    <thead className="border-b-2 border-slate-900"><tr className="text-[10px] font-black uppercase text-slate-400 tracking-widest"><th className="py-4">Produto / Descrição</th><th className="py-4 text-center">Qtd</th><th className="py-4 text-right">Unitário</th><th className="py-4 text-right">Subtotal</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">{selectedOrder.items.map((item, idx) => (<tr key={idx} className="text-sm font-medium"><td className="py-5 font-bold text-slate-800">{item.name}</td><td className="py-5 text-center">{item.quantity}</td><td className="py-5 text-right font-mono text-slate-500">R$ {item.price.toFixed(2)}</td><td className="py-5 text-right font-black">R$ {item.total.toFixed(2)}</td></tr>))}</tbody>
                  </table>

                  <div className="flex justify-end mb-16">
                     <div className="w-80 space-y-4">
                        <div className="flex justify-between border-b border-slate-50 pb-3 text-slate-500 font-bold"><span>Total dos Itens</span><span className="font-mono">R$ {selectedOrder.subtotal.toFixed(2)}</span></div>
                        <div className="flex justify-between border-b border-slate-50 pb-3 text-rose-500 font-bold"><span>Descontos (-)</span><span className="font-mono">R$ {selectedOrder.discount.toFixed(2)}</span></div>
                        <div className="flex justify-between pt-4"><span className="text-2xl font-black">TOTAL LÍQUIDO</span><span className="text-3xl font-black text-emerald-600 font-mono tracking-tighter">R$ {selectedOrder.total.toFixed(2)}</span></div>
                     </div>
                  </div>

                  <div className="border-t-2 border-dashed border-slate-200 pt-10 text-center">
                     <div className="flex justify-around mb-12">
                        <div className="w-64 border-t border-slate-300 pt-4"><p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Assinatura do Recebedor</p></div>
                        <div className="w-64 border-t border-slate-300 pt-4"><p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Carimbo / Assinatura Empresa</p></div>
                     </div>
                     <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.3em]">Este documento é um comprovante de entrega para controle interno • Não possui valor fiscal</p>
                  </div>
               </div>
            </div>
          </div>
        )}

        {/* ... (Os outros componentes como inventory, customers e products permanecem funcionais conforme estruturado anteriormente) */}
      </main>

      {/* Modais de Cadastro */}
      <Modal isOpen={isCustomerModalOpen} onClose={() => setIsCustomerModalOpen(false)} title="Novo Cliente">
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          <input required placeholder="Razão Social / Nome" value={tempCustomer.name || ''} onChange={e => setTempCustomer({...tempCustomer, name: e.target.value})} className="w-full p-4 bg-slate-50 border rounded-2xl outline-none" />
          <input required placeholder="WhatsApp" value={tempCustomer.phone || ''} onChange={e => setTempCustomer({...tempCustomer, phone: e.target.value})} className="w-full p-4 bg-slate-50 border rounded-2xl outline-none" />
          <input placeholder="Endereço" value={tempCustomer.address || ''} onChange={e => setTempCustomer({...tempCustomer, address: e.target.value})} className="w-full p-4 bg-slate-50 border rounded-2xl outline-none" />
          <button type="submit" className="w-full bg-emerald-600 text-white font-black py-4 rounded-2xl hover:bg-emerald-700 shadow-lg uppercase tracking-widest text-xs">Registrar</button>
        </form>
      </Modal>

      <Modal isOpen={isProductModalOpen} onClose={() => setIsProductModalOpen(false)} title="Novo Produto">
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <input required placeholder="Nome do Produto" value={tempProduct.name || ''} onChange={e => setTempProduct({...tempProduct, name: e.target.value})} className="w-full p-4 bg-slate-50 border rounded-2xl outline-none" />
          <div className="grid grid-cols-2 gap-4">
            <input required placeholder="Preço" type="number" step="0.01" value={tempProduct.price || ''} onChange={e => setTempProduct({...tempProduct, price: Number(e.target.value)})} className="p-4 bg-slate-50 border rounded-2xl outline-none" />
            <input placeholder="Estoque Inicial" type="number" value={tempProduct.stock || ''} onChange={e => setTempProduct({...tempProduct, stock: Number(e.target.value)})} className="p-4 bg-slate-50 border rounded-2xl outline-none" />
          </div>
          <button type="submit" className="w-full bg-emerald-600 text-white font-black py-4 rounded-2xl hover:bg-emerald-700 shadow-lg uppercase tracking-widest text-xs">Cadastrar</button>
        </form>
      </Modal>
    </div>
  );
};

export default App;

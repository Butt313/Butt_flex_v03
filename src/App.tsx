import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Printer, 
  CheckCircle2, 
  Clock, 
  Send, 
  Power, 
  ExternalLink, 
  AlertCircle,
  Phone,
  DollarSign,
  Maximize2,
  MoreVertical,
  Trash2,
  MessageSquare,
  LayoutDashboard,
  ClipboardList,
  Settings as SettingsIcon,
  Wallet,
  PieChart as PieChartIcon,
  TrendingUp,
  TrendingDown,
  Coffee,
  Package,
  Cpu,
  Sun,
  Moon,
  History,
  Palette,
  XCircle,
  Search,
  Archive,
  FileText
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { api } from './services/api';
import { Order, Expense, FinancialStats, RawMaterial, Settings, StockHistory } from './types';

type TabType = 'dashboard' | 'orders' | 'design' | 'expenses' | 'raw_materials' | 'printing' | 'records' | 'settings';
type ThemeType = 'dark' | 'light';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'designer' | 'printer'>('admin');
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [theme, setTheme] = useState<ThemeType>('dark');
  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([]);
  const [stockHistory, setStockHistory] = useState<StockHistory[]>([]);
  const [settings, setSettings] = useState<Settings>({});
  const [stats, setStats] = useState<FinancialStats | null>(null);
  const [timeRange, setTimeRange] = useState<'all' | '1d' | '1w' | '1m' | '1y' | 'custom'>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isMaterialModalOpen, setIsMaterialModalOpen] = useState(false);
  const [isAddDropdownOpen, setIsAddDropdownOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{ 
    isOpen: boolean, 
    title: string, 
    message: string, 
    onConfirm: () => void | Promise<void> 
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const confirmAction = (title: string, message: string, onConfirm: () => void | Promise<void>) => {
    setConfirmDialog({ isOpen: true, title, message, onConfirm });
  };

  useEffect(() => {
    loadData();
  }, [timeRange, startDate, endDate]);

  const loadData = async () => {
    setLoading(true);
    try {
      const r = timeRange === 'all' ? undefined : timeRange;
      const s = timeRange === 'custom' ? startDate : undefined;
      const e = timeRange === 'custom' ? endDate : undefined;
      const [ordersData, expensesData, statsData, materialsData, settingsData, stockHistoryData] = await Promise.all([
        api.getOrders(r, s, e),
        api.getExpenses(r, s, e),
        api.getFinancialStats(r, s, e),
        api.getRawMaterials(),
        api.getSettings(),
        api.getStockHistory()
      ]);
      setOrders(ordersData);
      setExpenses(expensesData);
      setStats(statsData);
      setRawMaterials(materialsData);
      setSettings(settingsData);
      setStockHistory(stockHistoryData);
    } catch (err) {
      console.error("Failed to load data", err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id: number, status: Order['status']) => {
    // Optimistic update
    const previousOrders = [...orders];
    setOrders(current => current.map(o => o.id === id ? { ...o, status } : o));

    try {
      await api.updateOrder(id, { status });
      await loadData();
      if (status === 'closed') {
        showNotification("Order closed successfully and moved to Records tab.");
      }
    } catch (err) {
      console.error("Update failed", err);
      setOrders(previousOrders);
      showNotification("Failed to update order status. Please try again.", "error");
    }
  };

  const handleDesignStatusChange = async (id: number, design_status: Order['design_status']) => {
    // Optimistic update
    const previousOrders = [...orders];
    setOrders(current => current.map(o => o.id === id ? { ...o, design_status } : o));

    try {
      await api.updateOrder(id, { design_status });
      await loadData();
    } catch (err) {
      console.error("Design status update failed", err);
      setOrders(previousOrders);
      showNotification("Failed to update design status.", "error");
    }
  };

  const handlePaymentToggle = async (id: number, current: number) => {
    const isNowVerified = current === 1 ? 0 : 1;
    const previousOrders = [...orders];
    
    // Optimistic update
    setOrders(currentOrders => currentOrders.map(o => {
      if (o.id === id) {
        return { 
          ...o, 
          payment_verified: isNowVerified,
          // If marking as paid, also set advance_payment to total_amount
          advance_payment: isNowVerified ? o.total_amount : o.advance_payment 
        };
      }
      return o;
    }));

    try {
      const updateData: any = { payment_verified: isNowVerified };
      if (isNowVerified) {
        const order = orders.find(o => o.id === id);
        if (order) updateData.advance_payment = order.total_amount;
      }
      
      await api.updateOrder(id, updateData);
      await loadData();
      if (isNowVerified) {
        showNotification("Payment marked as done successfully.");
      }
    } catch (err) {
      console.error("Payment toggle failed", err);
      setOrders(previousOrders);
      showNotification("Failed to update payment status.", "error");
    }
  };

  const handleNotify = (order: Order) => {
    const jazzCash = settings['VITE_JAZZCASH_NUMBER'] || '03XX-XXXXXXX';
    const location = settings['VITE_OFFICE_LOCATION_LINK'] || '#';
    const message = `Salam ${order.customer_name}, your print ${order.width}ft x ${order.height}ft is ready! Total: Rs. ${order.total_amount}. Please pay via JazzCash to ${jazzCash} and send the screenshot. Location: ${location}`;
    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/${order.phone_number}?text=${encoded}`, '_blank');
  };

  const handlePowerOn = async () => {
    try {
      await api.powerOn();
      showNotification("Power on command sent to PC and Printer!");
    } catch (err) {
      showNotification("Failed to send power command", "error");
    }
  };

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin'] },
    { id: 'design', label: 'Design', icon: Palette, roles: ['admin', 'designer'] },
    { id: 'orders', label: 'Orders', icon: ClipboardList, roles: ['admin', 'printer'] },
    { id: 'records', label: 'Records', icon: History, roles: ['admin'] },
    { id: 'printing', label: 'System', icon: Cpu, roles: ['admin', 'printer'] },
    { id: 'settings', label: 'Settings', icon: SettingsIcon, roles: ['admin', 'designer', 'printer'] },
  ].filter(tab => tab.roles.includes(userRole));

  useEffect(() => {
    if (isLoggedIn && !tabs.find(t => t.id === activeTab)) {
      setActiveTab(tabs[0]?.id as TabType || 'dashboard');
    }
  }, [userRole, isLoggedIn]);

  if (!isLoggedIn) {
    return <LoginScreen onLogin={(role) => {
      setUserRole(role as any);
      setIsLoggedIn(true);
      if (role === 'designer') setActiveTab('design');
      else if (role === 'printer') setActiveTab('orders');
      else setActiveTab('dashboard');
    }} theme={theme} setTheme={setTheme} />;
  }

  return (
    <div className={`min-h-screen font-sans pb-24 md:pb-8 transition-colors duration-300 ${
      theme === 'dark' ? 'bg-[#030712] text-slate-100' : 'bg-zinc-50 text-zinc-900'
    }`}>
      {/* Header */}
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b p-4 md:px-8 md:py-6 transition-colors duration-300 ${
        theme === 'dark' ? 'bg-[#030712]/80 border-slate-800/50' : 'bg-white/80 border-zinc-200'
      }`}>
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div>
            <h1 className={`text-2xl md:text-3xl font-black tracking-tighter uppercase italic transition-colors ${
              theme === 'dark' ? 'text-white' : 'text-zinc-900'
            }`}>
              Butt Graphics <span className="text-orange-500">.</span>
            </h1>
          </div>
          
          <div className="flex gap-2 items-center">
            <div className={`hidden lg:flex items-center gap-2 mr-4`}>
              <div className={`flex p-1 rounded-xl border transition-colors ${
                theme === 'dark' ? 'bg-slate-900 border-slate-800/50' : 'bg-white border-zinc-200'
              }`}>
                {[
                  { id: 'all', label: 'All' },
                  { id: '1d', label: '1D' },
                  { id: '1w', label: '1W' },
                  { id: '1m', label: '1M' },
                  { id: '1y', label: '1Y' },
                  { id: 'custom', label: 'Custom' },
                ].map(range => (
                  <button
                    key={range.id}
                    onClick={() => setTimeRange(range.id as any)}
                    className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                      timeRange === range.id
                        ? 'bg-orange-500 text-black'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {range.label}
                  </button>
                ))}
              </div>
              
              {timeRange === 'custom' && (
                <div className="flex items-center gap-2 animate-in fade-in slide-in-from-right-4 duration-300">
                  <input 
                    type="date" 
                    className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase border outline-none ${
                      theme === 'dark' ? 'bg-slate-900 border-slate-800/50 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                    }`}
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                  />
                  <span className="text-zinc-500 text-[10px] font-black uppercase">to</span>
                  <input 
                    type="date" 
                    className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase border outline-none ${
                      theme === 'dark' ? 'bg-slate-900 border-slate-800/50 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                    }`}
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                  />
                </div>
              )}
            </div>
            <button 
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className={`p-2 rounded-xl border transition-all active:scale-95 ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-slate-800/50 text-slate-400 hover:text-white' 
                  : 'bg-white border-zinc-200 text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <div className="relative">
              <button 
                onClick={() => setIsAddDropdownOpen(!isAddDropdownOpen)}
                className={`p-2 rounded-xl border transition-all active:scale-95 bg-orange-500 border-orange-500 text-black shadow-lg shadow-orange-500/20`}
              >
                <Plus className={`w-5 h-5 transition-transform ${isAddDropdownOpen ? 'rotate-45' : ''}`} />
              </button>

              <AnimatePresence>
                {isAddDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className={`absolute right-0 mt-2 w-48 rounded-2xl border shadow-2xl z-50 overflow-hidden ${
                      theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-zinc-200'
                    }`}
                  >
                    {[
                      { label: 'New Order', icon: ClipboardList, action: () => { setIsModalOpen(true); setEditingOrder(null); } },
                      { label: 'New Expense', icon: Wallet, action: () => setIsExpenseModalOpen(true) },
                      { label: 'New Material', icon: Package, action: () => setIsMaterialModalOpen(true) },
                    ].map((item, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          item.action();
                          setIsAddDropdownOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-colors ${
                          theme === 'dark' ? 'hover:bg-slate-800/50 text-zinc-300' : 'hover:bg-zinc-50 text-zinc-600'
                        }`}
                      >
                        <item.icon className="w-4 h-4 text-orange-500" />
                        {item.label}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-8">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <DashboardView 
                stats={stats} 
                orders={orders} 
                theme={theme} 
              />
            </motion.div>
          )}

          {activeTab === 'orders' && (
            <motion.div
              key="orders"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <OrdersView 
                orders={orders} 
                onStatusChange={handleStatusChange} 
                onPaymentToggle={handlePaymentToggle}
                onNotify={handleNotify}
                onDelete={async (id) => {
                  confirmAction("Delete Order", "Are you sure you want to delete this order?", async () => {
                    await api.deleteOrder(id);
                    loadData();
                    showNotification("Order deleted successfully.");
                  });
                }}
                onEdit={(order) => {
                  setEditingOrder(order);
                  setIsModalOpen(true);
                }}
                onNewOrder={() => setIsModalOpen(true)}
                theme={theme}
                confirmAction={confirmAction}
                showNotification={showNotification}
              />
            </motion.div>
          )}

          {activeTab === 'design' && (
            <motion.div
              key="design"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <DesignView 
                orders={orders} 
                onDesignStatusChange={handleDesignStatusChange}
                onEdit={(order) => {
                  setEditingOrder(order);
                  setIsModalOpen(true);
                }}
                onNewOrder={() => setIsModalOpen(true)}
                theme={theme}
              />
            </motion.div>
          )}

          {activeTab === 'records' && (
            <motion.div
              key="records"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <RecordsView theme={theme} />
            </motion.div>
          )}

          {activeTab === 'printing' && (
            <motion.div
              key="printing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <PrintingView onPowerOn={handlePowerOn} theme={theme} />
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <SettingsView 
                settings={settings} 
                onSave={async (key, value) => {
                  await api.updateSetting(key, value);
                  loadData();
                }}
                theme={theme}
                orders={orders}
                expenses={expenses}
                rawMaterials={rawMaterials}
                stockHistory={stockHistory}
                stats={stats}
                onUpdateMaterial={async (id, updates) => {
                  await api.updateRawMaterial(id, updates);
                  loadData();
                }}
                onAddExpense={() => setIsExpenseModalOpen(true)}
                onAddMaterial={() => setIsMaterialModalOpen(true)}
                onDeleteExpense={async (id) => {
                  confirmAction("Delete Expense", "Are you sure you want to delete this expense?", async () => {
                    await api.deleteExpense(id);
                    loadData();
                    showNotification("Expense deleted successfully.");
                  });
                }}
                onDeleteMaterial={async (id) => {
                  confirmAction("Delete Material", "Are you sure you want to delete this material?", async () => {
                    await api.deleteRawMaterial(id);
                    loadData();
                    showNotification("Material deleted successfully.");
                  });
                }}
                onClearRecords={async () => {
                  confirmAction("Clear All Records", "ARE YOU SURE? THIS WILL PERMANENTLY DELETE ALL CLOSED AND CANCELLED RECORDS.", async () => {
                    await api.clearRecords();
                    loadData();
                    showNotification("All records cleared successfully.");
                  });
                }}
                userRole={userRole}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Navigation (Mobile) */}
      <nav className={`fixed bottom-0 left-0 right-0 z-50 border-t md:hidden transition-colors duration-300 ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800/50' : 'bg-white border-zinc-200'
      }`}>
        <div className="flex justify-around items-center h-20 overflow-x-auto px-4">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`flex flex-col items-center gap-1 transition-colors min-w-[60px] ${
                activeTab === tab.id ? 'text-orange-500' : 'text-zinc-500'
              }`}
            >
              <tab.icon className="w-5 h-5" />
              <span className="text-[8px] font-bold uppercase tracking-tighter">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Desktop Sidebar Navigation */}
      <nav className="hidden md:flex fixed left-8 top-1/2 -translate-y-1/2 flex-col gap-3 z-40">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as TabType)}
            className={`p-3 rounded-2xl border transition-all group relative ${
              activeTab === tab.id 
                ? 'bg-orange-500 border-orange-500 text-black shadow-lg shadow-orange-500/20' 
                : theme === 'dark'
                  ? 'bg-slate-900 border-slate-800/50 text-zinc-500 hover:border-slate-800'
                  : 'bg-white border-zinc-200 text-zinc-400 hover:border-zinc-300'
            }`}
          >
            <tab.icon className="w-5 h-5" />
            <span className={`absolute left-full ml-4 px-3 py-1 text-[10px] font-bold uppercase rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap shadow-xl ${
              theme === 'dark' ? 'bg-slate-800 text-white' : 'bg-white text-zinc-900 border border-zinc-200'
            }`}>
              {tab.label}
            </span>
          </button>
        ))}
      </nav>

      {/* Modals */}
      {isModalOpen && (
        <OrderModal 
          onClose={() => {
            setIsModalOpen(false);
            setEditingOrder(null);
          }} 
          onSuccess={() => {
            setIsModalOpen(false);
            setEditingOrder(null);
            loadData();
          }} 
          theme={theme}
          initialData={editingOrder}
          settings={settings}
          orders={orders}
        />
      )}

      {isExpenseModalOpen && (
        <ExpenseModal 
          onClose={() => setIsExpenseModalOpen(false)} 
          onSuccess={() => {
            setIsExpenseModalOpen(false);
            loadData();
          }} 
          theme={theme}
        />
      )}

      {isMaterialModalOpen && (
        <MaterialModal 
          onClose={() => setIsMaterialModalOpen(false)} 
          onSuccess={() => {
            setIsMaterialModalOpen(false);
            loadData();
          }} 
          theme={theme}
        />
      )}

      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 border ${
              notification.type === 'success' 
                ? 'bg-emerald-500 text-white border-emerald-400' 
                : 'bg-red-500 text-white border-red-400'
            }`}
          >
            {notification.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="text-xs font-black uppercase tracking-widest">{notification.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmDialog.isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className={`relative w-full max-w-md p-8 rounded-[2.5rem] border shadow-2xl ${
                theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-zinc-200'
              }`}
            >
              <h3 className="text-xl font-black uppercase tracking-tighter mb-4">{confirmDialog.title}</h3>
              <p className="text-sm text-zinc-500 font-bold uppercase tracking-wide leading-relaxed mb-8">
                {confirmDialog.message}
              </p>
              <div className="flex gap-4">
                <button
                  onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
                  className={`flex-1 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] transition-all active:scale-95 ${
                    theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-900'
                  }`}
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                    await confirmDialog.onConfirm();
                  }}
                  className="flex-1 py-4 bg-orange-500 hover:bg-orange-600 text-black rounded-2xl font-black uppercase tracking-widest text-[10px] transition-all active:scale-95 shadow-lg shadow-orange-500/20"
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DashboardView({ stats, orders, theme }: { 
  stats: FinancialStats | null, 
  orders: Order[], 
  theme: ThemeType
}) {
  if (!stats) return null;

  const chartData = [
    { name: 'Profit', value: stats.profit, color: '#10b981' },
    { name: 'Raw Materials', value: stats.breakdown.rawMaterials, color: '#f59e0b' },
    { name: 'Outdoor', value: stats.breakdown.outdoor, color: '#3b82f6' },
    { name: 'Utility', value: stats.breakdown.utility, color: '#a855f7' },
    { name: 'Outsourced', value: stats.breakdown.outsourced, color: '#ef4444' },
    { name: 'Pending', value: stats.pendingAmount, color: '#6366f1' },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2 className="text-xl font-black uppercase tracking-widest">Financial Overview</h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Row 1: Pie Chart (2/3) and Stats (1/3) */}
        <div className={`lg:col-span-2 border rounded-3xl p-6 md:p-8 transition-colors ${
          theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
        }`}>
          <h3 className="text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2">
            <PieChartIcon className="w-5 h-5 text-orange-500" />
            Financial Breakdown
          </h3>
          <div className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={120}
                  paddingAngle={8}
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: theme === 'dark' ? '#18181b' : '#fff', 
                    border: `1px solid ${theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`, 
                    borderRadius: '16px',
                    boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)'
                  }}
                  itemStyle={{ color: theme === 'dark' ? '#fff' : '#000', fontSize: '12px', fontWeight: 'bold' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-1 grid grid-cols-1 gap-4">
          <StatCard label="Total Profit" value={`Rs. ${stats.profit.toLocaleString()}`} icon={TrendingUp} color="text-emerald-500" theme={theme} />
          <StatCard label="Total Expenses" value={`Rs. ${stats.totalExpenses.toLocaleString()}`} icon={TrendingDown} color="text-red-500" theme={theme} />
          <StatCard label="Pending Amount" value={`Rs. ${stats.pendingAmount.toLocaleString()}`} icon={Clock} color="text-orange-500" theme={theme} />
          <StatCard label="Total Revenue" value={`Rs. ${stats.totalRevenue.toLocaleString()}`} icon={DollarSign} color="text-blue-500" theme={theme} />
        </div>

        {/* Row 2: Design Status (1/3) and Recent Orders (2/3) */}
        <div className={`lg:col-span-1 border rounded-3xl p-6 md:p-8 transition-colors ${
          theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
        }`}>
          <h3 className="text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2">
            <Palette className="w-5 h-5 text-orange-500" />
            Design Status
          </h3>
          <div className="flex flex-col gap-3">
            {[
              { label: 'Pending', count: orders.filter(o => o.design_status === 'pending' && o.status !== 'cancelled' && o.status !== 'closed').length, color: 'text-orange-500', bg: 'bg-orange-500/10' },
              { label: 'In Design', count: orders.filter(o => o.design_status === 'in_design' && o.status !== 'cancelled' && o.status !== 'closed').length, color: 'text-blue-500', bg: 'bg-blue-500/10' },
              { label: 'Approved', count: orders.filter(o => o.design_status === 'approved' && o.status !== 'cancelled' && o.status !== 'closed').length, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
            ].map(status => (
              <div key={status.label} className={`flex items-center justify-between p-4 rounded-2xl ${status.bg} border border-slate-800/50`}>
                <span className={`text-[10px] font-black uppercase tracking-widest ${status.color}`}>{status.label}</span>
                <span className={`text-xl font-black ${status.color}`}>{status.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={`lg:col-span-2 border rounded-3xl p-6 md:p-8 transition-colors ${
          theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
        }`}>
          <h3 className="text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2">
            <Clock className="w-5 h-5 text-orange-500" />
            Recent Orders
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orders.filter(o => o.status !== 'cancelled' && o.status !== 'closed').slice(0, 4).map(order => (
              <div key={order.id} className={`p-4 rounded-2xl transition-all ${
                theme === 'dark' ? 'bg-slate-800/50 hover:bg-slate-800' : 'bg-zinc-50 hover:bg-zinc-100'
              }`}>
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="text-xs font-black uppercase tracking-tight truncate w-32">{order.customer_name}</p>
                    <p className="text-[10px] text-zinc-500 font-mono">ID: #{order.id}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-black text-orange-500">Rs. {order.total_amount}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center mt-4">
                  <p className="text-[8px] text-zinc-500 font-mono">{new Date(order.created_at).toLocaleDateString()}</p>
                  <span className={`px-2 py-0.5 rounded-[4px] text-[8px] font-black uppercase tracking-tighter ${
                    order.payment_verified ? 'bg-emerald-500/10 text-emerald-500' : 'bg-orange-500/10 text-orange-500'
                  }`}>
                    {order.payment_verified ? 'Paid' : 'Pending'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function OrdersView({ 
  orders, 
  onStatusChange, 
  onPaymentToggle, 
  onNotify, 
  onDelete, 
  onEdit, 
  onNewOrder, 
  theme,
  confirmAction,
  showNotification
}: { 
  orders: Order[], 
  onStatusChange: (id: number, status: Order['status']) => void,
  onPaymentToggle: (id: number, current: number) => void,
  onNotify: (order: Order) => void,
  onDelete: (id: number) => void,
  onEdit: (order: Order) => void,
  onNewOrder: () => void,
  theme: ThemeType,
  confirmAction: (title: string, message: string, onConfirm: () => Promise<void>) => void,
  showNotification: (message: string, type?: 'success' | 'error') => void
}) {
  const activeOrders = orders.filter(o => o.status !== 'closed' && o.status !== 'cancelled');

  const columns: { title: string; status: Order['status']; color: string; icon: any }[] = [
    { title: 'Wait List', status: 'waitlist', color: theme === 'dark' ? 'border-orange-500/50 bg-orange-500/5' : 'border-orange-200 bg-orange-50', icon: Clock },
    { title: 'In Progress', status: 'in_progress', color: theme === 'dark' ? 'border-blue-500/50 bg-blue-500/5' : 'border-blue-200 bg-blue-50', icon: Printer },
    { title: 'Completed', status: 'completed', color: theme === 'dark' ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-emerald-200 bg-emerald-50', icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button 
          onClick={onNewOrder}
          className="bg-orange-500 hover:bg-orange-600 text-black px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-orange-500/20 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          New Order
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
      {columns.map((col) => (
        <div key={col.status} className={`flex flex-col rounded-3xl border p-4 md:p-6 transition-colors ${col.color}`}>
          <div className="flex items-center justify-between mb-6 px-2">
            <div className="flex items-center gap-2">
              <col.icon className="w-5 h-5" />
              <h2 className="font-black uppercase tracking-widest text-xs">{col.title}</h2>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
              theme === 'dark' ? 'bg-slate-800' : 'bg-black/5'
            }`}>
              {activeOrders.filter(o => o.status === col.status).length}
            </span>
          </div>

          <div className="flex flex-col gap-4">
            <AnimatePresence mode="popLayout">
              {activeOrders
                .filter(o => o.status === col.status)
                .map((order) => (
                  <OrderCard 
                    key={order.id} 
                    order={order} 
                    onStatusChange={onStatusChange}
                    onPaymentToggle={onPaymentToggle}
                    onNotify={onNotify}
                    onDelete={onDelete}
                    onEdit={onEdit}
                    theme={theme}
                    confirmAction={confirmAction}
                    showNotification={showNotification}
                  />
                ))}
            </AnimatePresence>
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}

function ExpensesView({ expenses, onAdd, onDelete, stats, theme }: { expenses: Expense[], onAdd: () => void, onDelete: (id: number) => void, stats: FinancialStats | null, theme: ThemeType }) {
  const categories = {
    raw_material: { label: 'Raw Materials', icon: Package, color: 'text-orange-500' },
    outdoor: { label: 'Outdoor (Food/Drinks)', icon: Coffee, color: 'text-blue-500' },
    utility: { label: 'Utilities', icon: SettingsIcon, color: 'text-purple-500' },
    other: { label: 'Other', icon: MoreVertical, color: 'text-zinc-500' },
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-black uppercase tracking-widest">Expense Management</h2>
        <button 
          onClick={onAdd}
          className={`border px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'bg-slate-800/50 hover:bg-slate-800 border-slate-800' : 'bg-white hover:bg-zinc-50 border-zinc-200'
          }`}
        >
          <Plus className="w-4 h-4" />
          Add Expense
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {expenses.map(expense => {
            const cat = categories[expense.category];
            return (
              <div key={expense.id} className={`border p-4 rounded-2xl flex items-center justify-between transition-colors ${
                theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-100 shadow-sm'
              }`}>
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-zinc-50'} ${cat.color}`}>
                    <cat.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-black uppercase tracking-tight">{expense.description}</p>
                    <p className="text-[10px] text-zinc-500 font-mono">{new Date(expense.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="text-sm font-black">Rs. {expense.amount.toLocaleString()}</p>
                    <p className="text-[10px] text-zinc-500 uppercase font-bold">{cat.label}</p>
                  </div>
                  <button 
                    onClick={() => onDelete(expense.id)}
                    className={`p-2 rounded-lg border transition-colors ${
                      theme === 'dark' 
                        ? 'bg-slate-800 border-slate-700/50 text-zinc-500 hover:text-red-500 hover:border-red-500/50' 
                        : 'bg-zinc-100 border-zinc-200 text-zinc-400 hover:text-red-500 hover:border-red-500/50'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-6">
          <div className={`border rounded-3xl p-6 transition-colors ${
            theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
          }`}>
            <h3 className="text-xs font-black uppercase tracking-widest mb-6">Expense Summary</h3>
            <div className="space-y-4">
              {Object.entries(categories).map(([key, cat]) => {
                const amount = expenses.filter(e => e.category === key).reduce((acc, e) => acc + e.amount, 0);
                return (
                  <div key={key} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <cat.icon className={`w-4 h-4 ${cat.color}`} />
                      <span className="text-[10px] font-bold text-zinc-400 uppercase">{cat.label}</span>
                    </div>
                    <span className="text-xs font-black">Rs. {amount.toLocaleString()}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PrintingView({ onPowerOn, theme }: { onPowerOn: () => void, theme: ThemeType }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-8 space-y-6">
        <section className={`border rounded-3xl overflow-hidden transition-colors ${
          theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
        }`}>
          <div className={`p-6 border-b flex items-center justify-between ${
            theme === 'dark' ? 'border-slate-800/50' : 'border-zinc-100'
          }`}>
            <h3 className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
              <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              Live Camera Feed
            </h3>
            <Maximize2 className="w-4 h-4 text-zinc-500 cursor-pointer" />
          </div>
          <div className="aspect-video bg-black flex items-center justify-center relative group">
            {import.meta.env.VITE_CAMERA_FEED_URL ? (
              <iframe 
                src={import.meta.env.VITE_CAMERA_FEED_URL} 
                className="w-full h-full border-0"
                allow="autoplay"
              />
            ) : (
              <div className="text-center p-8">
                <AlertCircle className="w-8 h-8 text-zinc-700 mx-auto mb-2" />
                <p className="text-[10px] text-zinc-600 uppercase font-bold">Camera Feed Offline</p>
              </div>
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className={`border rounded-3xl p-6 transition-colors ${
            theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
          }`}>
            <h3 className="text-xs font-black uppercase tracking-widest mb-6">Ink Levels</h3>
            <div className="space-y-4">
              <InkBar label="Cyan" percent={65} color="bg-cyan-500" theme={theme} />
              <InkBar label="Magenta" percent={42} color="bg-pink-500" theme={theme} />
              <InkBar label="Yellow" percent={88} color="bg-yellow-500" theme={theme} />
              <InkBar label="Black" percent={15} color={theme === 'dark' ? 'bg-slate-100' : 'bg-slate-900'} theme={theme} />
            </div>
          </div>
          <div className={`border rounded-3xl p-6 transition-colors ${
            theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
          }`}>
            <h3 className="text-xs font-black uppercase tracking-widest mb-6">Paper Status</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-400 uppercase">Current Roll</span>
                <span className="text-xs font-black">10ft Vinyl</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-400 uppercase">Remaining</span>
                <span className="text-xs font-black">~45 ft</span>
              </div>
              <div className={`w-full rounded-full h-2 mt-2 ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-zinc-100'}`}>
                <div className="bg-emerald-500 h-full rounded-full" style={{ width: '45%' }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 space-y-6">
        <div className={`border rounded-3xl p-6 transition-colors ${
          theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
        }`}>
          <h3 className="text-xs font-black uppercase tracking-widest mb-6">Hardware Controls</h3>
          <button 
            onClick={onPowerOn}
            className="w-full flex items-center justify-center gap-3 bg-orange-500 hover:bg-orange-600 text-black p-6 rounded-2xl transition-all active:scale-95 shadow-lg shadow-orange-500/20"
          >
            <Power className="w-6 h-6" />
            <span className="font-black uppercase text-sm tracking-widest">Master Power On</span>
          </button>
          
          <div className="mt-8 space-y-4">
            <HardwareStatus label="Main PC" status="Online" />
            <HardwareStatus label="Printer" status="Standby" />
            <HardwareStatus label="Smart Plug" status="Online" />
          </div>
        </div>

        <div className={`border rounded-3xl p-6 transition-colors ${
          theme === 'dark' ? 'bg-red-500/5 border-red-500/20' : 'bg-red-50 border-red-100'
        }`}>
          <h3 className="text-xs font-black uppercase tracking-widest text-red-500 mb-4 flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            Recent Issues
          </h3>
          <div className="space-y-3">
            <p className="text-[10px] text-zinc-400 leading-relaxed italic">
              "Ink low alert on Black channel. Please replace before next large job."
            </p>
            <p className="text-[10px] text-zinc-500 font-mono">2026-02-23 01:00</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, theme }: { label: string, value: string, icon: any, color: string, theme: ThemeType }) {
  return (
    <div className={`border p-6 rounded-3xl transition-colors ${
      theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
    }`}>
      <div className="flex items-center gap-3 mb-4">
        <div className={`p-2 rounded-lg ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-zinc-50'} ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">{label}</span>
      </div>
      <p className="text-2xl font-black tracking-tight">{value}</p>
    </div>
  );
}

function InkBar({ label, percent, color, theme }: { label: string, percent: number, color: string, theme: ThemeType }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-[10px] font-bold uppercase">
        <span className="text-zinc-400">{label}</span>
        <span className={percent < 20 ? 'text-red-500' : theme === 'dark' ? 'text-slate-100' : 'text-zinc-900'}>{percent}%</span>
      </div>
      <div className={`w-full rounded-full h-1.5 ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-zinc-100'}`}>
        <div className={`${color} h-full rounded-full transition-all duration-1000`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function HardwareStatus({ label, status }: { label: string, status: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] font-bold text-zinc-400 uppercase">{label}</span>
      <div className="flex items-center gap-2">
        <span className={`w-1.5 h-1.5 rounded-full ${status === 'Online' ? 'bg-emerald-500' : 'bg-orange-500'}`} />
        <span className="text-[10px] font-black uppercase">{status}</span>
      </div>
    </div>
  );
}

function OrderCard({ order, onStatusChange, onPaymentToggle, onNotify, onDelete, onEdit, theme, confirmAction, showNotification }: OrderCardProps) {
  const due = order.total_amount - (order.advance_payment || 0);
  
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={`border rounded-2xl p-4 shadow-xl transition-colors group ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800/50 hover:border-slate-800' : 'bg-white border-zinc-200 hover:border-zinc-300'
      }`}
    >
      <div className="flex justify-between items-start mb-3">
        <div>
          <h4 className="font-black text-base leading-tight">{order.customer_name}</h4>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-[10px] text-zinc-500 font-mono">{order.width}ft x {order.height}ft</p>
            {order.design_id && (
              <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter ${
                theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'
              }`}>
                ID: {order.design_id}
              </span>
            )}
            {order.material_type && (
              <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter ${
                theme === 'dark' ? 'bg-orange-500/10 text-orange-500' : 'bg-orange-100 text-orange-600'
              }`}>
                {order.material_type}
              </span>
            )}
            {order.is_emergency === 1 && (
              <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter bg-red-500/10 text-red-500 animate-pulse">
                Emergency
              </span>
            )}
            {order.print_time_est && (
              <span className="flex items-center gap-1 text-[8px] font-black uppercase text-blue-500">
                <Clock className="w-2 h-2" />
                {order.print_time_est}
              </span>
            )}
          </div>
          <p className="text-[8px] text-zinc-500 font-mono mt-1">
            {new Date(order.created_at).toLocaleString()}
          </p>
        </div>
        <div className="flex gap-1">
          <button 
            onClick={() => onEdit(order)}
            className={`p-1.5 rounded-lg border transition-colors ${
              theme === 'dark' 
                ? 'bg-slate-800 border-slate-700 text-zinc-500 hover:text-blue-500 hover:border-blue-500/50' 
                : 'bg-zinc-100 border-zinc-200 text-zinc-400 hover:text-blue-500 hover:border-blue-500/50'
            }`}
            title="Edit Order"
          >
            <Palette className="w-4 h-4" />
          </button>
          <button 
            onClick={() => onPaymentToggle(order.id, order.payment_verified)}
            className={`p-1.5 rounded-lg border transition-colors ${
              order.payment_verified 
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-500' 
                : theme === 'dark' 
                  ? 'bg-slate-800 border-slate-700 text-zinc-500 hover:text-white' 
                  : 'bg-zinc-100 border-zinc-200 text-zinc-400 hover:text-zinc-900'
            }`}
            title="Verify Payment"
          >
            <DollarSign className="w-4 h-4" />
          </button>
          <button 
            onClick={() => onDelete(order.id)}
            className={`p-1.5 rounded-lg border transition-colors ${
              theme === 'dark' 
                ? 'bg-slate-800 border-slate-700 text-zinc-500 hover:text-red-500 hover:border-red-500/50' 
                : 'bg-zinc-100 border-zinc-200 text-zinc-400 hover:text-red-500 hover:border-red-500/50'
            }`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {order.file_url && (
        <div className={`aspect-video rounded-xl mb-4 flex items-center justify-center overflow-hidden border ${
          theme === 'dark' ? 'bg-black/40 border-slate-800/50' : 'bg-zinc-100 border-zinc-200'
        }`}>
          <img src={order.file_url} alt="Preview" className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" />
        </div>
      )}

      <div className={`grid grid-cols-3 gap-2 mt-4 pt-4 border-t ${
        theme === 'dark' ? 'border-slate-800/50' : 'border-zinc-100'
      }`}>
        <div className="flex flex-col">
          <span className="text-[8px] font-bold text-zinc-500 uppercase">Total</span>
          <span className="font-black text-orange-500 text-[10px]">Rs. {order.total_amount.toLocaleString()}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-[8px] font-bold text-zinc-500 uppercase">Paid</span>
          <span className="font-black text-emerald-500 text-[10px]">Rs. {(order.advance_payment || 0).toLocaleString()}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-[8px] font-bold text-zinc-500 uppercase">Due</span>
          <span className="font-black text-red-500 text-[10px]">Rs. {due.toLocaleString()}</span>
        </div>
      </div>
      
      <div className="flex gap-2 mt-4">
          {order.status === 'waitlist' && (
            <button 
              onClick={() => onStatusChange(order.id, 'in_progress')}
              className="bg-blue-500 hover:bg-blue-600 text-white p-2 rounded-lg transition-all active:scale-95 shadow-lg shadow-blue-500/20"
              title="Send to Printer"
            >
              <Printer className="w-4 h-4" />
            </button>
          )}
          {order.status === 'in_progress' && (
            <button 
              onClick={() => onStatusChange(order.id, 'completed')}
              className="bg-emerald-500 hover:bg-emerald-600 text-white p-2 rounded-lg transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
              title="Mark Completed"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
          {order.status === 'completed' && (
            <>
              <button 
                onClick={() => onNotify(order)}
                className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-green-600/20"
              >
                <MessageSquare className="w-4 h-4" />
                <span className="text-[10px] font-black uppercase">Notify</span>
              </button>
              <button 
                onClick={async (e) => {
                  e.stopPropagation();
                  const currentDue = (order.total_amount || 0) - (order.advance_payment || 0);
                  const confirmMsg = currentDue > 0 
                    ? `ARE YOU SURE YOU WANT TO CLOSE THIS ORDER? \n\nWarning: This order has Rs. ${currentDue.toLocaleString()} due payment pending.`
                    : 'ARE YOU SURE YOU WANT TO CLOSE THIS ORDER? \n\nThis will move the job to the permanent records section.';
                  
                  confirmAction("Close Order", confirmMsg, async () => {
                    try {
                      await onStatusChange(order.id, 'closed');
                    } catch (err) {
                      console.error("Failed to close order", err);
                      showNotification("Error closing order. Please try again.", "error");
                    }
                  });
                }}
                className={`px-3 py-2 rounded-lg flex items-center gap-2 transition-all active:scale-95 shadow-lg ${
                  theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-white shadow-slate-900/20' : 'bg-zinc-800 hover:bg-black text-white shadow-zinc-800/20'
                }`}
                title="Close Order & Archive"
              >
                <Archive className="w-4 h-4" />
                <span className="text-[10px] font-black uppercase">Close Order</span>
              </button>
            </>
          )}
          {order.status !== 'cancelled' && order.status !== 'completed' && (
            <button 
              onClick={() => onStatusChange(order.id, 'cancelled')}
              className={`p-2 rounded-lg border transition-colors ${
                theme === 'dark' ? 'bg-slate-800 border-slate-700 text-zinc-500 hover:text-red-500' : 'bg-zinc-100 border-zinc-200 text-zinc-400 hover:text-red-500'
              }`}
              title="Cancel Order"
            >
              <XCircle className="w-4 h-4" />
            </button>
          )}
        </div>
      </motion.div>
    );
}

interface OrderCardProps {
  key?: React.Key;
  order: Order;
  onStatusChange: (id: number, status: Order['status']) => void | Promise<void>;
  onPaymentToggle: (id: number, current: number) => void | Promise<void>;
  onNotify: (order: Order) => void;
  onDelete: (id: number) => void | Promise<void>;
  onEdit: (order: Order) => void;
  theme: ThemeType;
  confirmAction: (title: string, message: string, onConfirm: () => Promise<void>) => void;
  showNotification: (message: string, type?: 'success' | 'error') => void;
}

function DesignView({ orders, onDesignStatusChange, onEdit, onNewOrder, theme }: { orders: Order[], onDesignStatusChange: (id: number, status: Order['design_status']) => void, onEdit: (order: Order) => void, onNewOrder: () => void, theme: ThemeType }) {
  const columns: { title: string; status: Order['design_status']; color: string; icon: any }[] = [
    { title: 'Pending', status: 'pending', color: theme === 'dark' ? 'border-slate-500/50 bg-slate-500/5' : 'border-zinc-200 bg-zinc-50', icon: Clock },
    { title: 'In Design', status: 'in_design', color: theme === 'dark' ? 'border-blue-500/50 bg-blue-500/5' : 'border-blue-200 bg-blue-50', icon: Palette },
    { title: 'Approved', status: 'approved', color: theme === 'dark' ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-emerald-200 bg-emerald-50', icon: CheckCircle2 },
  ];

  const activeOrders = orders.filter(o => o.status === 'waitlist' || o.status === 'in_progress');

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button 
          onClick={onNewOrder}
          className="bg-orange-500 hover:bg-orange-600 text-black px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-orange-500/20 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          New Design
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {columns.map((col) => (
        <div key={col.status} className={`flex flex-col rounded-3xl border ${col.color} p-4 md:p-6 transition-all`}>
          <div className="flex items-center justify-between mb-6 px-2">
            <div className="flex items-center gap-2">
              <col.icon className="w-5 h-5" />
              <h2 className="font-black uppercase tracking-widest text-xs">{col.title}</h2>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
              theme === 'dark' ? 'bg-slate-800/50' : 'bg-black/5'
            }`}>
              {activeOrders.filter(o => o.design_status === col.status).length}
            </span>
          </div>

          <div className="flex flex-col gap-4">
            {activeOrders
              .filter(o => o.design_status === col.status)
              .map((order) => (
                <div key={order.id} className={`border rounded-2xl p-4 shadow-xl transition-all group ${
                  theme === 'dark' ? 'bg-slate-900 border-slate-800/50' : 'bg-white border-zinc-200'
                }`}>
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-black text-sm leading-tight">{order.customer_name}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-[10px] text-zinc-500 font-mono">{order.width}x{order.height}ft</p>
                        {order.design_id && (
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter ${
                            theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'
                          }`}>
                            ID: {order.design_id}
                          </span>
                        )}
                        {order.material_type && (
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter ${
                            theme === 'dark' ? 'bg-orange-500/10 text-orange-500' : 'bg-orange-100 text-orange-600'
                          }`}>
                            {order.material_type}
                          </span>
                        )}
                        {order.is_emergency === 1 && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter bg-red-500/10 text-red-500">
                            Emergency
                          </span>
                        )}
                      </div>
                      {order.design_time_est && (
                        <p className="text-[8px] text-blue-500 font-black uppercase mt-1 flex items-center gap-1">
                          <Clock className="w-2 h-2" />
                          Design: {order.design_time_est}
                        </p>
                      )}
                      <p className="text-[8px] text-zinc-500 font-mono mt-1">
                        {new Date(order.created_at).toLocaleString()}
                      </p>
                    </div>
                    <button 
                      onClick={() => onEdit(order)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        theme === 'dark' 
                          ? 'bg-slate-800 border-slate-700 text-zinc-500 hover:text-blue-500 hover:border-blue-500/50' 
                          : 'bg-zinc-100 border-zinc-200 text-zinc-400 hover:text-blue-500 hover:border-blue-500/50'
                      }`}
                      title="Edit Order"
                    >
                      <Palette className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex gap-2 mt-4">
                    {order.design_status === 'pending' && (
                      <button 
                        onClick={() => onDesignStatusChange(order.id, 'in_design')}
                        className="w-full bg-blue-500 hover:bg-blue-600 text-white text-[10px] font-black uppercase py-2 rounded-lg transition-all active:scale-95 shadow-lg shadow-blue-500/20"
                      >
                        Start Design
                      </button>
                    )}
                    {order.design_status === 'in_design' && (
                      <button 
                        onClick={() => onDesignStatusChange(order.id, 'approved')}
                        className="w-full bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black uppercase py-2 rounded-lg transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
                      >
                        Approve
                      </button>
                    )}
                    {order.design_status === 'approved' && (
                      <div className="w-full text-center text-emerald-500 text-[10px] font-black uppercase py-2 bg-emerald-500/10 rounded-lg">
                        Ready to Print
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}

function RawMaterialsView({ materials, stockHistory, onAdd, onUpdate, onDelete, theme }: { materials: RawMaterial[], stockHistory: StockHistory[], onAdd: () => void, onUpdate: (id: number, updates: Partial<RawMaterial>) => void, onDelete: (id: number) => void, theme: ThemeType }) {
  const [addingInventory, setAddingInventory] = useState<{id: number, qty: string} | null>(null);

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-black uppercase tracking-widest">Inventory Management</h2>
        <button 
          onClick={onAdd}
          className={`border px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'bg-slate-800/50 hover:bg-slate-800 border-slate-800' : 'bg-white hover:bg-zinc-50 border-zinc-200'
          }`}
        >
          <Plus className="w-4 h-4" />
          Add Material
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {materials.map(material => (
          <div key={material.id} className={`border p-6 rounded-3xl transition-colors relative group ${
            theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
          }`}>
            <button 
              onClick={() => onDelete(material.id)}
              className={`absolute top-4 right-4 p-2 rounded-lg border opacity-0 group-hover:opacity-100 transition-all ${
                theme === 'dark' 
                  ? 'bg-slate-800 border-slate-700 text-zinc-500 hover:text-red-500 hover:border-red-500/50' 
                  : 'bg-zinc-100 border-zinc-200 text-zinc-400 hover:text-red-500 hover:border-red-500/50'
              }`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <div className="flex justify-between items-start mb-6">
              <div className={`p-3 rounded-xl ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-zinc-50'} text-orange-500`}>
                <Package className="w-6 h-6" />
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black uppercase text-zinc-500">Stock Level</p>
                <p className={`text-xl font-black ${material.quantity <= material.min_stock ? 'text-red-500' : 'text-emerald-500'}`}>
                  {material.quantity} {material.unit}
                </p>
              </div>
            </div>
            <h3 className="font-black uppercase tracking-tight mb-1">{material.name}</h3>
            <div className="flex flex-col gap-1 mb-4">
              <p className="text-[10px] text-zinc-500 font-mono">Supplier: {material.supplier_name || 'N/A'}</p>
              <p className="text-[10px] text-zinc-500 font-mono">Rate: Rs. {material.rate || 0} / {material.unit}</p>
              <p className="text-[10px] text-zinc-500 font-mono">Last Updated: {new Date(material.last_updated).toLocaleString()}</p>
            </div>
            
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <button 
                  onClick={() => onUpdate(material.id, { quantity: material.quantity + 10 })}
                  className="flex-1 bg-orange-500 hover:bg-orange-600 text-black text-[10px] font-black uppercase py-2 rounded-lg transition-all active:scale-95 shadow-lg shadow-orange-500/20"
                >
                  +10 {material.unit}
                </button>
                <button 
                  onClick={() => onUpdate(material.id, { quantity: Math.max(0, material.quantity - 10) })}
                  className={`flex-1 border text-[10px] font-black uppercase py-2 rounded-lg transition-all active:scale-95 ${
                    theme === 'dark' ? 'border-slate-800 text-zinc-400 hover:text-white' : 'border-zinc-200 text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  -10 {material.unit}
                </button>
              </div>
              {material.supplier_name && (
                <div className="space-y-2">
                  {addingInventory?.id === material.id ? (
                    <div className="flex gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
                      <input 
                        autoFocus
                        type="number" 
                        placeholder="Qty"
                        className={`w-full px-3 py-2 rounded-lg text-[10px] font-black border outline-none ${
                          theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                        }`}
                        value={addingInventory.qty}
                        onChange={e => setAddingInventory({ ...addingInventory, qty: e.target.value })}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            const val = parseFloat(addingInventory.qty);
                            if (!isNaN(val)) {
                              onUpdate(material.id, { quantity: material.quantity + val });
                              setAddingInventory(null);
                            }
                          }
                          if (e.key === 'Escape') setAddingInventory(null);
                        }}
                      />
                      <button 
                        onClick={() => {
                          const val = parseFloat(addingInventory.qty);
                          if (!isNaN(val)) {
                            onUpdate(material.id, { quantity: material.quantity + val });
                            setAddingInventory(null);
                          }
                        }}
                        className="bg-emerald-500 text-white px-3 py-2 rounded-lg text-[10px] font-black uppercase"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <button 
                      onClick={() => setAddingInventory({ id: material.id, qty: '' })}
                      className="w-full bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black uppercase py-2 rounded-lg transition-all active:scale-95 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
                    >
                      <Plus className="w-3 h-3" />
                      Add Inventory
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {stockHistory.length > 0 && (
        <div className="mt-12">
          <h3 className="text-lg font-black uppercase tracking-widest mb-6">Stock Deduction History</h3>
          <div className={`rounded-3xl border overflow-hidden ${theme === 'dark' ? 'border-slate-800' : 'border-zinc-200'}`}>
            <table className="w-full text-left text-sm">
              <thead className={`text-[10px] uppercase tracking-widest ${theme === 'dark' ? 'bg-slate-800/50 text-zinc-500' : 'bg-zinc-50 text-zinc-500'}`}>
                <tr>
                  <th className="px-6 py-4 font-black">Date</th>
                  <th className="px-6 py-4 font-black">Material</th>
                  <th className="px-6 py-4 font-black">Order #</th>
                  <th className="px-6 py-4 font-black">Customer</th>
                  <th className="px-6 py-4 font-black text-right">Deducted Qty</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${theme === 'dark' ? 'divide-slate-800/50' : 'divide-zinc-200'}`}>
                {stockHistory.map((history) => (
                  <tr key={history.id} className={`transition-colors ${theme === 'dark' ? 'hover:bg-slate-800/30' : 'hover:bg-zinc-50'}`}>
                    <td className="px-6 py-4 text-xs font-mono text-zinc-400">
                      {new Date(history.date).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 font-bold">{history.material_name}</td>
                    <td className="px-6 py-4 font-mono text-zinc-400">#{history.order_id}</td>
                    <td className="px-6 py-4">{history.customer_name}</td>
                    <td className="px-6 py-4 text-right font-black text-red-500">
                      -{history.quantity_deducted}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function OrderDetailsModal({ order, onClose, theme }: { order: Order, onClose: () => void, theme: ThemeType }) {
  const due = order.total_amount - (order.advance_payment || 0);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`border rounded-[2.5rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="p-8 md:p-10 overflow-y-auto">
          <div className="flex justify-between items-start mb-10">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="px-3 py-1 bg-orange-500 text-black text-[10px] font-black uppercase rounded-full tracking-widest">
                  Order Details
                </span>
                <span className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">
                  #{order.id}
                </span>
              </div>
              <h2 className="text-3xl font-black uppercase tracking-tighter leading-none">{order.customer_name}</h2>
              <p className="text-zinc-500 font-mono text-sm mt-2">{order.phone_number}</p>
            </div>
            <button onClick={onClose} className="p-3 rounded-2xl hover:bg-zinc-100 dark:hover:bg-slate-800/50 transition-colors">
              <Plus className="w-6 h-6 rotate-45" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
            <div className="space-y-6">
              <div>
                <p className="text-[10px] font-black uppercase text-zinc-500 mb-2 tracking-widest">Job Information</p>
                <div className={`p-6 rounded-3xl space-y-4 ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-zinc-50'}`}>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold uppercase text-zinc-500">Material</span>
                    <span className="text-xs font-black uppercase">{order.material_type || 'Flex'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold uppercase text-zinc-500">Dimensions</span>
                    <span className="text-xs font-black uppercase">{order.width}ft x {order.height}ft</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold uppercase text-zinc-500">Design ID</span>
                    <span className="text-xs font-black uppercase text-orange-500">{order.design_id || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold uppercase text-zinc-500">Status</span>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                      order.status === 'closed' 
                        ? (theme === 'dark' ? 'bg-slate-500/10 text-slate-400' : 'bg-zinc-100 text-zinc-600')
                        : order.status === 'cancelled'
                        ? (theme === 'dark' ? 'bg-red-500/10 text-red-400' : 'bg-red-50 text-red-600')
                        : (theme === 'dark' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-50 text-emerald-600')
                    }`}>
                      {order.status}
                    </span>
                  </div>
                </div>
              </div>

              {order.file_url && (
                <div>
                  <p className="text-[10px] font-black uppercase text-zinc-500 mb-2 tracking-widest">Attachment</p>
                  <a 
                    href={order.file_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className={`flex items-center gap-3 p-4 rounded-2xl border transition-all ${
                      theme === 'dark' ? 'bg-slate-800/50 border-slate-800 hover:border-slate-700' : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <FileText className="w-5 h-5 text-orange-500" />
                    <span className="text-[10px] font-black uppercase truncate">{order.file_url.split('/').pop()}</span>
                    <ExternalLink className="w-3 h-3 ml-auto text-zinc-500" />
                  </a>
                </div>
              )}
            </div>

            <div>
              <p className="text-[10px] font-black uppercase text-zinc-500 mb-2 tracking-widest">Financial Summary</p>
              <div className={`p-6 rounded-3xl space-y-4 ${theme === 'dark' ? 'bg-slate-800/50' : 'bg-zinc-50'}`}>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold uppercase text-zinc-500">Rate</span>
                  <span className="text-xs font-black uppercase">Rs. {order.rate}/sqft</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold uppercase text-zinc-500">Total Amount</span>
                  <span className="text-xs font-black uppercase">Rs. {order.total_amount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold uppercase text-zinc-500">Advance</span>
                  <span className="text-xs font-black uppercase text-emerald-500">Rs. {order.advance_payment?.toLocaleString() || '0'}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold uppercase text-zinc-500">Discount</span>
                    <span className="text-xs font-black uppercase text-red-500">-Rs. {order.discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="pt-4 border-t border-zinc-200 dark:border-slate-800 flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase">Balance Due</span>
                  <span className={`text-lg font-black ${due > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                    Rs. {due.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center text-[10px] font-bold uppercase text-zinc-500 tracking-widest">
            <div className="flex items-center gap-2">
              <Clock className="w-3 h-3" />
              Created: {new Date(order.created_at).toLocaleString()}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function RecordsView({ theme }: { theme: ThemeType }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    const fetchRecords = async () => {
      setLoading(true);
      try {
        const data = await api.getOrders('all');
        setOrders(data);
      } catch (err) {
        console.error("Failed to fetch records", err);
      } finally {
        setLoading(false);
      }
    };
    fetchRecords();
  }, []);

  const filteredOrders = orders.filter(o => 
    o.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.id.toString().includes(searchQuery)
  );

  const closedOrders = filteredOrders.filter(o => o.status === 'closed');
  const cancelledOrders = filteredOrders.filter(o => o.status === 'cancelled');

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input 
            type="text" 
            placeholder="Search by Customer Name or ID..."
            className={`w-full pl-12 pr-4 py-3 rounded-2xl border outline-none transition-all ${
              theme === 'dark' ? 'bg-slate-900 border-slate-800 focus:border-orange-500' : 'bg-white border-zinc-200 focus:border-orange-500 shadow-sm'
            }`}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div>
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-500">
            <Archive className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tighter">Completed & Closed Jobs</h2>
            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">{closedOrders.length} Records Found</p>
          </div>
        </div>
        
        <div className={`border rounded-3xl overflow-hidden transition-colors ${
          theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b text-[10px] font-black uppercase tracking-widest text-zinc-500 ${
                  theme === 'dark' ? 'border-slate-800/50 bg-slate-800/50' : 'border-zinc-100 bg-zinc-50'
                }`}>
                  <th className="px-6 py-4">ID</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Size</th>
                  <th className="px-6 py-4">Material</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {closedOrders.map(order => (
                  <tr key={order.id} className={`transition-colors ${
                    theme === 'dark' ? 'hover:bg-slate-800/50' : 'hover:bg-zinc-50'
                  }`}>
                    <td className="px-6 py-4 text-[10px] font-black text-orange-500">#{order.id}</td>
                    <td className="px-6 py-4 text-[10px] font-mono text-zinc-500">
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <button 
                        onClick={() => setSelectedOrder(order)}
                        className="text-left hover:text-orange-500 transition-colors group"
                      >
                        <p className="text-xs font-black uppercase tracking-tight group-hover:underline">{order.customer_name}</p>
                        <p className="text-[10px] text-zinc-500 font-mono">{order.phone_number}</p>
                      </button>
                    </td>
                    <td className="px-6 py-4 text-xs font-bold">{order.width}x{order.height} ft</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                        theme === 'dark' ? 'bg-orange-500/10 text-orange-500' : 'bg-orange-100 text-orange-600'
                      }`}>
                        {order.material_type || 'Flex'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                        order.status === 'closed' 
                          ? (theme === 'dark' ? 'bg-slate-500/10 text-slate-400' : 'bg-zinc-100 text-zinc-600')
                          : (theme === 'dark' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-50 text-emerald-600')
                      }`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <p className="text-xs font-black text-emerald-500">Rs. {order.total_amount.toLocaleString()}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 rounded-2xl bg-red-500/10 text-red-500">
            <XCircle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tighter">Cancelled Jobs</h2>
            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">{cancelledOrders.length} Records Found</p>
          </div>
        </div>

        <div className={`border rounded-3xl overflow-hidden transition-colors ${
          theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b text-[10px] font-black uppercase tracking-widest text-zinc-500 ${
                  theme === 'dark' ? 'border-slate-800/50 bg-slate-800/50' : 'border-zinc-100 bg-zinc-50'
                }`}>
                  <th className="px-6 py-4">ID</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Size</th>
                  <th className="px-6 py-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {cancelledOrders.map(order => (
                  <tr key={order.id} className={`transition-colors ${
                    theme === 'dark' ? 'hover:bg-slate-800/50' : 'hover:bg-zinc-50'
                  }`}>
                    <td className="px-6 py-4 text-[10px] font-black text-zinc-500">#{order.id}</td>
                    <td className="px-6 py-4 text-[10px] font-mono text-zinc-500">
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <button 
                        onClick={() => setSelectedOrder(order)}
                        className="text-left hover:text-orange-500 transition-colors group"
                      >
                        <p className="text-xs font-black uppercase tracking-tight group-hover:underline">{order.customer_name}</p>
                      </button>
                    </td>
                    <td className="px-6 py-4 text-xs font-bold">{order.width}x{order.height} ft</td>
                    <td className="px-6 py-4 text-right">
                      <p className="text-xs font-black text-red-500">Rs. {order.total_amount.toLocaleString()}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {selectedOrder && (
        <OrderDetailsModal 
          order={selectedOrder} 
          onClose={() => setSelectedOrder(null)} 
          theme={theme} 
        />
      )}
    </div>
  );
}

function LoginScreen({ onLogin, theme, setTheme }: { onLogin: (role: string) => void, theme: ThemeType, setTheme: (t: ThemeType) => void }) {
  const [role, setRole] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.login(role, password);
      if (res.success) {
        onLogin(role);
      } else {
        setError(res.error || 'Invalid password');
      }
    } catch (err) {
      setError('Connection failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-300 ${
      theme === 'dark' ? 'bg-[#030712] text-white' : 'bg-zinc-50 text-zinc-900'
    }`}>
      <div className="absolute top-8 right-8">
        <button 
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className={`p-3 rounded-2xl border transition-all active:scale-95 ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800/50 text-zinc-400' : 'bg-white border-zinc-200 text-zinc-500'
          }`}
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`w-full max-w-md p-8 rounded-[2.5rem] border shadow-2xl ${
          theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-orange-500 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-orange-500/20 rotate-3">
            <Palette className="w-10 h-10 text-black" />
          </div>
          <h1 className="text-3xl font-black tracking-tighter uppercase italic">Butt Graphics</h1>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mt-2">Professional Print Management</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 ml-1">Select Role</label>
            <div className="grid grid-cols-3 gap-2">
              {['admin', 'designer', 'printer'].map(r => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${
                    role === r 
                      ? 'bg-orange-500 border-orange-500 text-black shadow-lg shadow-orange-500/20' 
                      : (theme === 'dark' ? 'bg-slate-800/50 border-slate-800/50 text-zinc-500' : 'bg-zinc-50 border-zinc-200 text-zinc-500')
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 ml-1">Password</label>
            <input 
              type="password"
              required
              placeholder="••••••"
              className={`w-full px-5 py-4 rounded-2xl border outline-none transition-all text-sm font-bold ${
                theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
              }`}
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-2 p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] font-black uppercase tracking-widest"
            >
              <AlertCircle className="w-4 h-4" />
              {error}
            </motion.div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-5 bg-orange-500 text-black rounded-2xl font-black uppercase tracking-[0.2em] text-xs shadow-2xl shadow-orange-500/20 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Enter Workspace'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

function SettingsView({ 
  settings, 
  onSave, 
  theme, 
  orders, 
  expenses, 
  rawMaterials, 
  stockHistory,
  stats,
  onUpdateMaterial,
  onDeleteExpense, 
  onDeleteMaterial, 
  onAddExpense, 
  onAddMaterial,
  onClearRecords,
  userRole
}: { 
  settings: Settings, 
  onSave: (key: string, value: string) => void, 
  theme: ThemeType,
  orders: Order[],
  expenses: Expense[],
  rawMaterials: RawMaterial[],
  stockHistory: StockHistory[],
  stats: FinancialStats | null,
  onUpdateMaterial: (id: number, updates: Partial<RawMaterial>) => void,
  onDeleteExpense: (id: number) => void,
  onDeleteMaterial: (id: number) => void,
  onAddExpense: () => void,
  onAddMaterial: () => void,
  onClearRecords: () => void,
  userRole: string
}) {
  const [localSettings, setLocalSettings] = useState(settings);
  const [activeSubTab, setActiveSubTab] = useState<'general' | 'expenses' | 'materials' | 'records' | 'security' | 'help'>('general');
  const [passwords, setPasswords] = useState({ old: '', new: '', confirm: '' });
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  const fields = [
    { key: 'VITE_JAZZCASH_NUMBER', label: 'JazzCash Number', placeholder: '03XX-XXXXXXX' },
    { key: 'VITE_OFFICE_LOCATION_LINK', label: 'Office Location Link', placeholder: 'https://maps.google.com/...' },
    { key: 'VITE_CAMERA_FEED_URL', label: 'Camera Feed URL', placeholder: 'https://...' },
    { key: 'BUSINESS_NAME', label: 'Business Name', placeholder: 'Butt Graphics' },
    { key: 'rate_flex', label: 'Rate: Flex (per SqFt)', placeholder: 'e.g. 25' },
    { key: 'rate_vinyl', label: 'Rate: Vinyl (per SqFt)', placeholder: 'e.g. 45' },
    { key: 'rate_sticker', label: 'Rate: Sticker (per SqFt)', placeholder: 'e.g. 35' },
    { key: 'rate_backlit', label: 'Rate: Backlit (per SqFt)', placeholder: 'e.g. 65' },
    { key: 'rate_cloth', label: 'Rate: Cloth (per SqFt)', placeholder: 'e.g. 55' },
    { key: 'emergency_multiplier', label: 'Emergency Multiplier', placeholder: 'e.g. 1.5' },
  ];

  const subTabs = [
    { id: 'general', label: 'General', icon: SettingsIcon, roles: ['admin'] },
    { id: 'expenses', label: 'Expenses', icon: Wallet, roles: ['admin'] },
    { id: 'materials', label: 'Inventory', icon: Package, roles: ['admin'] },
    { id: 'records', label: 'Records', icon: History, roles: ['admin'] },
    { id: 'security', label: 'Security', icon: Cpu, roles: ['admin', 'designer', 'printer'] },
    { id: 'help', label: 'Help', icon: AlertCircle, roles: ['admin', 'designer', 'printer'] },
  ].filter(t => t.roles.includes(userRole));

  useEffect(() => {
    if (!subTabs.find(t => t.id === activeSubTab)) {
      setActiveSubTab(subTabs[0]?.id as any || 'help');
    }
  }, [userRole]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError('');
    setPassSuccess('');
    if (passwords.new !== passwords.confirm) {
      setPassError('Passwords do not match');
      return;
    }
    try {
      const res = await api.changePassword(userRole, passwords.old, passwords.new);
      if (res.success) {
        setPassSuccess('Password updated successfully');
        setPasswords({ old: '', new: '', confirm: '' });
      } else {
        setPassError(res.error || 'Failed to update password');
      }
    } catch (err) {
      setPassError('Connection failed');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2 p-1 rounded-2xl border transition-colors w-fit mx-auto md:mx-0" style={{
        backgroundColor: theme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
        borderColor: theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'
      }}>
        {subTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
              activeSubTab === tab.id
                ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {activeSubTab === 'general' && (
          <motion.div
            key="general"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`max-w-2xl border rounded-3xl p-6 md:p-8 transition-colors overflow-hidden ${
              theme === 'dark' ? 'bg-slate-900/50 border-slate-800/50' : 'bg-white border-zinc-200 shadow-sm'
            }`}
          >
            <h2 className="text-xl font-black uppercase tracking-widest mb-8 flex items-center gap-2">
              <SettingsIcon className="w-6 h-6 text-orange-500" />
              Application Settings
            </h2>
            
            <div className="space-y-6">
              {fields.map(field => (
                <div key={field.key} className="overflow-hidden">
                  <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">{field.label}</label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input 
                      type="text" 
                      className={`flex-1 border rounded-xl px-4 py-3 outline-none transition-colors min-w-0 ${
                        theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                      }`}
                      value={localSettings[field.key] || ''}
                      placeholder={field.placeholder}
                      onChange={e => setLocalSettings({...localSettings, [field.key]: e.target.value})}
                    />
                    <button 
                      onClick={() => onSave(field.key, localSettings[field.key] || '')}
                      className="bg-orange-500 hover:bg-orange-600 text-black font-black uppercase px-6 py-3 rounded-xl transition-all active:scale-95 whitespace-nowrap"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {activeSubTab === 'expenses' && (
          <motion.div
            key="expenses"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <ExpensesView 
              expenses={expenses} 
              onDelete={onDeleteExpense}
              onAdd={onAddExpense}
              stats={stats}
              theme={theme}
            />
          </motion.div>
        )}

        {activeSubTab === 'materials' && (
          <motion.div
            key="materials"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <RawMaterialsView 
              materials={rawMaterials} 
              stockHistory={stockHistory}
              onDelete={onDeleteMaterial}
              onAdd={onAddMaterial}
              onUpdate={onUpdateMaterial}
              theme={theme}
            />
          </motion.div>
        )}

        {activeSubTab === 'records' && (
          <motion.div
            key="records"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="flex justify-end">
              <button 
                onClick={onClearRecords}
                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-red-500/20 transition-all active:scale-95"
              >
                <Trash2 className="w-4 h-4" />
                Clear All Records
              </button>
            </div>
            <RecordsView theme={theme} />
          </motion.div>
        )}

        {activeSubTab === 'security' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-md">
            <h3 className="text-sm font-black uppercase tracking-widest mb-6">Change Password</h3>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Current Password</label>
                <input 
                  type="password"
                  required
                  className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={passwords.old}
                  onChange={e => setPasswords({...passwords, old: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">New Password</label>
                <input 
                  type="password"
                  required
                  className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={passwords.new}
                  onChange={e => setPasswords({...passwords, new: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Confirm New Password</label>
                <input 
                  type="password"
                  required
                  className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={passwords.confirm}
                  onChange={e => setPasswords({...passwords, confirm: e.target.value})}
                />
              </div>
              {passError && <p className="text-[10px] font-black uppercase text-red-500">{passError}</p>}
              {passSuccess && <p className="text-[10px] font-black uppercase text-emerald-500">{passSuccess}</p>}
              <button type="submit" className="w-full py-4 bg-orange-500 text-black rounded-xl font-black uppercase tracking-widest text-[10px]">
                Update Password
              </button>
            </form>
          </motion.div>
        )}

        {activeSubTab === 'help' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            <div className="prose prose-sm prose-zinc dark:prose-invert max-w-none">
              <h3 className="text-xl font-black uppercase tracking-tighter mb-4">User Manual & Help</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className={`p-6 rounded-3xl border ${theme === 'dark' ? 'bg-slate-800/50 border-slate-800' : 'bg-zinc-50 border-zinc-200'}`}>
                  <h4 className="text-sm font-black uppercase tracking-widest text-orange-500 mb-3">For Designers</h4>
                  <ul className="text-[10px] font-bold uppercase tracking-wider space-y-2 text-zinc-500">
                    <li>• Access the "Design" tab to see pending jobs.</li>
                    <li>• Update status to "In Design" when starting.</li>
                    <li>• Upload design files or enter Design ID (6 digits).</li>
                    <li>• Mark as "Approved" to automatically move to print waitlist.</li>
                  </ul>
                </div>

                <div className={`p-6 rounded-3xl border ${theme === 'dark' ? 'bg-slate-800/50 border-slate-800' : 'bg-zinc-50 border-zinc-200'}`}>
                  <h4 className="text-sm font-black uppercase tracking-widest text-blue-500 mb-3">For Printers</h4>
                  <ul className="text-[10px] font-bold uppercase tracking-wider space-y-2 text-zinc-500">
                    <li>• Access "Orders" tab to see the print waitlist.</li>
                    <li>• Move jobs to "In Progress" when printing starts.</li>
                    <li>• Mark as "Completed" to deduct material from inventory.</li>
                    <li>• Use "System" tab to power on hardware remotely.</li>
                  </ul>
                </div>

                <div className={`p-6 rounded-3xl border ${theme === 'dark' ? 'bg-slate-800/50 border-slate-800' : 'bg-zinc-50 border-zinc-200'}`}>
                  <h4 className="text-sm font-black uppercase tracking-widest text-emerald-500 mb-3">For Admins</h4>
                  <ul className="text-[10px] font-bold uppercase tracking-wider space-y-2 text-zinc-500">
                    <li>• Monitor financial breakdown on Dashboard.</li>
                    <li>• Manage expenses and inventory in Settings.</li>
                    <li>• Verify payments and handle customer notifications.</li>
                    <li>• Configure rates and emergency multipliers.</li>
                  </ul>
                </div>

                <div className={`p-6 rounded-3xl border ${theme === 'dark' ? 'bg-slate-800/50 border-slate-800' : 'bg-zinc-50 border-zinc-200'}`}>
                  <h4 className="text-sm font-black uppercase tracking-widest text-red-500 mb-3">Design IDs</h4>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 leading-relaxed">
                    Design IDs are 6-digit numbers used to track specific artwork. When creating a new order, you can either generate a new ID or select an existing one from the design library.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MaterialModal({ onClose, onSuccess, theme }: { onClose: () => void, onSuccess: () => void, theme: ThemeType }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    quantity: '',
    unit: 'ft',
    min_stock: '10',
    rate: '',
    supplier_name: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const amount = (parseFloat(formData.quantity) || 0) * (parseFloat(formData.rate) || 0);
      await api.createRawMaterial({
        ...formData,
        quantity: parseFloat(formData.quantity),
        min_stock: parseFloat(formData.min_stock),
        rate: parseFloat(formData.rate) || 0
      });
      
      // Automatically add to expenses
      await api.createExpense({
        category: 'raw_material',
        description: `Stock Purchase: ${formData.name} (${formData.quantity} ${formData.unit})`,
        amount: amount
      });

      onSuccess();
    } catch (err) {
      alert("Failed to add material");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`border rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="p-6 md:p-8 overflow-y-auto">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-black uppercase tracking-tighter">Add Raw Material</h2>
            <button onClick={onClose} className="text-zinc-500 hover:text-white">
              <Plus className="w-6 h-6 rotate-45" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Material Name</label>
                <input 
                  required
                  type="text" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Initial Quantity</label>
                <input 
                  required
                  type="number" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.quantity}
                  onChange={e => setFormData({...formData, quantity: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Unit</label>
                <input 
                  required
                  type="text" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.unit}
                  onChange={e => setFormData({...formData, unit: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Rate (per Unit)</label>
                <input 
                  required
                  type="number" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.rate}
                  onChange={e => setFormData({...formData, rate: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Min Stock Alert</label>
                <input 
                  required
                  type="number" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.min_stock}
                  onChange={e => setFormData({...formData, min_stock: e.target.value})}
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Supplier Name</label>
                <input 
                  type="text" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.supplier_name}
                  onChange={e => setFormData({...formData, supplier_name: e.target.value})}
                />
              </div>
            </div>

            <button 
              type="submit"
              disabled={isSubmitting}
              className={`w-full bg-orange-500 hover:bg-orange-600 text-black font-black uppercase py-4 rounded-xl shadow-lg shadow-orange-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${
                isSubmitting ? 'opacity-70 cursor-not-allowed' : ''
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                  Adding...
                </>
              ) : (
                'Add Material'
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
function OrderModal({ onClose, onSuccess, theme, initialData, settings, orders }: { onClose: () => void, onSuccess: () => void, theme: ThemeType, initialData?: Order | null, settings: Settings, orders: Order[] }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDesignList, setShowDesignList] = useState(false);
  const [formData, setFormData] = useState({
    customer_name: initialData?.customer_name || '',
    phone_number: initialData?.phone_number || '',
    width: initialData?.width?.toString() || '',
    height: initialData?.height?.toString() || '',
    rate: initialData?.rate?.toString() || '',
    advance_payment: initialData?.advance_payment?.toString() || '0',
    discount: initialData?.discount?.toString() || '0',
    file_url: initialData?.file_url || '',
    material_type: initialData?.material_type || 'Flex',
    is_emergency: initialData?.is_emergency || 0,
    design_time_est: initialData?.design_time_est || '',
    print_time_est: initialData?.print_time_est || '',
    design_id: initialData?.design_id || ''
  });

  const generateDesignId = () => {
    const id = Math.floor(100000 + Math.random() * 900000).toString();
    setFormData(prev => ({ ...prev, design_id: id }));
  };

  // Auto-fill rate when material type changes
  useEffect(() => {
    if (!initialData) {
      const rateKey = `rate_${formData.material_type.toLowerCase()}`;
      if (settings[rateKey]) {
        setFormData(prev => ({ ...prev, rate: settings[rateKey] }));
      }
    }
  }, [formData.material_type, settings, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const data = {
        ...formData,
        width: parseFloat(formData.width),
        height: parseFloat(formData.height),
        rate: parseFloat(formData.rate),
        advance_payment: parseFloat(formData.advance_payment) || 0,
        discount: parseFloat(formData.discount) || 0,
        is_emergency: formData.is_emergency
      };

      if (initialData) {
        await api.updateOrder(initialData.id, data);
      } else {
        await api.createOrder(data);
      }
      onSuccess();
    } catch (err) {
      console.error(err);
      alert(`Failed to ${initialData ? 'update' : 'create'} order. Please check your connection and try again.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const emergencyMultiplier = parseFloat(settings.emergency_multiplier || '1.5');
  const baseRate = parseFloat(formData.rate) || 0;
  const finalRate = formData.is_emergency ? baseRate * emergencyMultiplier : baseRate;
  
  const total = ((parseFloat(formData.width) || 0) * (parseFloat(formData.height) || 0) * finalRate) - (parseFloat(formData.discount) || 0);
  const due = total - (parseFloat(formData.advance_payment) || 0);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`border rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="p-6 md:p-8 overflow-y-auto">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-black uppercase tracking-tighter">{initialData ? 'Edit Order' : 'Create New Order'}</h2>
            <button onClick={onClose} className="text-zinc-500 hover:text-white">
              <Plus className="w-6 h-6 rotate-45" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Order Priority</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData({...formData, is_emergency: 0})}
                    className={`p-4 rounded-2xl border text-left transition-all flex flex-col gap-1 ${
                      formData.is_emergency === 0 
                        ? (theme === 'dark' ? 'border-emerald-500 bg-emerald-500/10' : 'border-emerald-500 bg-emerald-50') 
                        : (theme === 'dark' ? 'border-slate-800 bg-slate-800/50 opacity-40' : 'border-zinc-200 bg-zinc-50 opacity-40')
                    }`}
                  >
                    <p className={`text-[10px] font-black uppercase tracking-widest ${formData.is_emergency === 0 ? 'text-emerald-500' : 'text-zinc-500'}`}>Normal Printing</p>
                    <p className="text-[8px] text-zinc-500 font-mono">Standard rates</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({...formData, is_emergency: 1})}
                    className={`p-4 rounded-2xl border text-left transition-all flex flex-col gap-1 ${
                      formData.is_emergency === 1 
                        ? (theme === 'dark' ? 'border-red-500 bg-red-500/10' : 'border-red-500 bg-red-50') 
                        : (theme === 'dark' ? 'border-slate-800 bg-slate-800/50 opacity-40' : 'border-zinc-200 bg-zinc-50 opacity-40')
                    }`}
                  >
                    <p className={`text-[10px] font-black uppercase tracking-widest ${formData.is_emergency === 1 ? 'text-red-500' : 'text-zinc-500'}`}>Emergency Design & Print</p>
                    <p className="text-[8px] text-zinc-500 font-mono">{settings.emergency_multiplier || '1.5'}x Rate</p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Design Time (Est)</label>
                <input 
                  type="text" 
                  placeholder="e.g. 2 hours"
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.design_time_est}
                  onChange={e => setFormData({...formData, design_time_est: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Printing Time (Est)</label>
                <input 
                  type="text" 
                  placeholder="e.g. 1 day"
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.print_time_est}
                  onChange={e => setFormData({...formData, print_time_est: e.target.value})}
                />
              </div>

              <div className="col-span-2">
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Design ID (6 Digits)</label>
                <div className="flex gap-2 relative">
                  <input 
                    type="text" 
                    placeholder="e.g. 123456"
                    maxLength={6}
                    className={`flex-1 border rounded-xl px-4 py-3 outline-none transition-colors font-mono ${
                      theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                    }`}
                    value={formData.design_id}
                    onChange={e => setFormData({...formData, design_id: e.target.value.replace(/\D/g, '')})}
                    onFocus={() => setShowDesignList(true)}
                  />
                  <button
                    type="button"
                    onClick={generateDesignId}
                    className={`px-4 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest ${
                      theme === 'dark' ? 'bg-slate-800/50 border-slate-800 hover:bg-slate-800' : 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    Generate
                  </button>

                  <AnimatePresence>
                    {showDesignList && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setShowDesignList(false)} />
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          className={`absolute top-full left-0 right-0 mt-2 max-h-48 overflow-y-auto rounded-2xl border shadow-2xl z-50 ${
                            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-zinc-200'
                          }`}
                        >
                          <div className="p-2 border-b border-slate-800/50">
                            <p className="text-[8px] font-black uppercase text-zinc-500 px-2">Recent Designs</p>
                          </div>
                          {Array.from(new Set(orders.map(o => o.design_id).filter(Boolean))).slice(0, 10).map(id => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                setFormData({...formData, design_id: id || ''});
                                setShowDesignList(false);
                              }}
                              className={`w-full text-left px-4 py-3 text-[10px] font-black font-mono transition-colors ${
                                theme === 'dark' ? 'hover:bg-slate-800/50 text-zinc-300' : 'hover:bg-zinc-50 text-zinc-600'
                              }`}
                            >
                              ID: {id}
                            </button>
                          ))}
                          {orders.filter(o => o.design_id).length === 0 && (
                            <p className="px-4 py-3 text-[8px] font-bold text-zinc-500 uppercase">No designs found</p>
                          )}
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="col-span-2">
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Customer Name</label>
                <input 
                  required
                  type="text" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.customer_name}
                  onChange={e => setFormData({...formData, customer_name: e.target.value})}
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Phone Number</label>
                <input 
                  required
                  type="tel" 
                  placeholder="923001234567"
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.phone_number}
                  onChange={e => setFormData({...formData, phone_number: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Width (ft)</label>
                <input 
                  required
                  type="number" 
                  step="0.1"
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.width}
                  onChange={e => setFormData({...formData, width: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Height (ft)</label>
                <input 
                  required
                  type="number" 
                  step="0.1"
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.height}
                  onChange={e => setFormData({...formData, height: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Rate (per SqFt)</label>
                <input 
                  required
                  type="number" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.rate}
                  onChange={e => setFormData({...formData, rate: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Advance Payment</label>
                <input 
                  type="number" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.advance_payment}
                  onChange={e => setFormData({...formData, advance_payment: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Discount</label>
                <input 
                  type="number" 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.discount}
                  onChange={e => setFormData({...formData, discount: e.target.value})}
                />
              </div>
              <div className="col-span-2 grid grid-cols-2 gap-4">
                <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl px-4 py-3">
                  <span className="block text-[10px] font-black uppercase text-orange-500/60">Total</span>
                  <span className="font-black text-orange-500">Rs. {total.toLocaleString()}</span>
                </div>
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                  <span className="block text-[10px] font-black uppercase text-red-500/60">Due</span>
                  <span className="font-black text-red-500">Rs. {due.toLocaleString()}</span>
                </div>
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Material Type</label>
                <select 
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.material_type}
                  onChange={e => setFormData({...formData, material_type: e.target.value})}
                >
                  <option value="Flex">Flex</option>
                  <option value="Vinyl">Vinyl</option>
                  <option value="Sticker">Sticker</option>
                  <option value="Backlit">Backlit</option>
                  <option value="Cloth">Cloth</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Design Preview URL (Optional)</label>
                <input 
                  type="url" 
                  placeholder="https://..."
                  className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                    theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                  }`}
                  value={formData.file_url}
                  onChange={e => setFormData({...formData, file_url: e.target.value})}
                />
              </div>
            </div>

            <button 
              type="submit"
              disabled={isSubmitting}
              className={`w-full bg-orange-500 hover:bg-orange-600 text-black font-black uppercase py-4 rounded-xl shadow-lg shadow-orange-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${
                isSubmitting ? 'opacity-70 cursor-not-allowed' : ''
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                  {initialData ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                initialData ? 'Update Order' : 'Create Order'
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}

function ExpenseModal({ onClose, onSuccess, theme }: { onClose: () => void, onSuccess: () => void, theme: ThemeType }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    category: 'raw_material',
    description: '',
    amount: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.createExpense({
        ...formData,
        category: formData.category as any,
        amount: parseFloat(formData.amount)
      });
      onSuccess();
    } catch (err) {
      alert("Failed to add expense");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`border rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="p-6 md:p-8 overflow-y-auto">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-black uppercase tracking-tighter">Add Expense</h2>
            <button onClick={onClose} className="text-zinc-500 hover:text-white">
              <Plus className="w-6 h-6 rotate-45" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Category</label>
              <select 
                className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                  theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                }`}
                value={formData.category}
                onChange={e => setFormData({...formData, category: e.target.value as any})}
              >
                <option value="raw_material">Raw Materials</option>
                <option value="outdoor">Outdoor (Food/Drinks)</option>
                <option value="utility">Utilities</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Description</label>
              <input 
                required
                type="text" 
                className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                  theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                }`}
                value={formData.description}
                onChange={e => setFormData({...formData, description: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase text-zinc-500 mb-2">Amount (Rs.)</label>
              <input 
                required
                type="number" 
                className={`w-full border rounded-xl px-4 py-3 outline-none transition-colors ${
                  theme === 'dark' ? 'bg-slate-800 border-slate-700 focus:border-orange-500' : 'bg-zinc-50 border-zinc-200 focus:border-orange-500'
                }`}
                value={formData.amount}
                onChange={e => setFormData({...formData, amount: e.target.value})}
              />
            </div>

            <button 
              type="submit"
              disabled={isSubmitting}
              className={`w-full bg-orange-500 hover:bg-orange-600 text-black font-black uppercase py-4 rounded-xl shadow-lg shadow-orange-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${
                isSubmitting ? 'opacity-70 cursor-not-allowed' : ''
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                  Adding...
                </>
              ) : (
                'Add Expense'
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}

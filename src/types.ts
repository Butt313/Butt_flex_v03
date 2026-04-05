export interface Order {
  id: number;
  customer_name: string;
  phone_number: string;
  width: number;
  height: number;
  rate: number;
  total_amount: number;
  advance_payment: number;
  discount: number;
  status: 'waitlist' | 'in_progress' | 'completed' | 'cancelled' | 'closed';
  payment_verified: number;
  is_outsourced: number;
  outsource_cost: number;
  file_url: string;
  design_status: 'pending' | 'in_design' | 'approved';
  material_type?: string;
  is_emergency: number;
  design_time_est?: string;
  print_time_est?: string;
  design_id?: string;
  created_at: string;
}

export interface RawMaterial {
  id: number;
  name: string;
  quantity: number;
  unit: string;
  rate?: number;
  supplier_name?: string;
  min_stock: number;
  last_updated: string;
}

export interface Settings {
  [key: string]: string;
}

export interface Expense {
  id: number;
  category: 'raw_material' | 'outdoor' | 'utility' | 'other';
  description: string;
  amount: number;
  date: string;
}

export interface FinancialStats {
  totalRevenue: number;
  pendingAmount: number;
  totalExpenses: number;
  profit: number;
  breakdown: {
    rawMaterials: number;
    outdoor: number;
    utility: number;
    outsourced: number;
  };
}

export interface StockHistory {
  id: number;
  material_id: number;
  order_id: number;
  quantity_deducted: number;
  date: string;
  material_name?: string;
  customer_name?: string;
}

export type OrderStatus = Order['status'];

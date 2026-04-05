import { Order, Expense, FinancialStats, RawMaterial, Settings } from "../types";

const handleResponse = async (res: Response) => {
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "An unknown error occurred" }));
    throw new Error(error.error || `Request failed with status ${res.status}`);
  }
  return res.json();
};

export const api = {
  async getOrders(range?: string, start?: string, end?: string): Promise<Order[]> {
    const params = new URLSearchParams();
    if (range) params.append('range', range);
    if (start) params.append('start', start);
    if (end) params.append('end', end);
    const url = `/api/orders?${params.toString()}`;
    const res = await fetch(url);
    return handleResponse(res);
  },

  async createOrder(order: Partial<Order>): Promise<Order> {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
    });
    return handleResponse(res);
  },

  async updateOrder(id: number, updates: Partial<Order>): Promise<Order> {
    const res = await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    return handleResponse(res);
  },

  async deleteOrder(id: number): Promise<void> {
    const res = await fetch(`/api/orders/${id}`, { method: "DELETE" });
    await handleResponse(res);
  },

  async clearRecords(): Promise<void> {
    const res = await fetch("/api/orders/records/clear", { method: "DELETE" });
    await handleResponse(res);
  },

  async getExpenses(range?: string, start?: string, end?: string): Promise<Expense[]> {
    const params = new URLSearchParams();
    if (range) params.append('range', range);
    if (start) params.append('start', start);
    if (end) params.append('end', end);
    const url = `/api/expenses?${params.toString()}`;
    const res = await fetch(url);
    return handleResponse(res);
  },

  async createExpense(expense: Partial<Expense>): Promise<Expense> {
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(expense),
    });
    return handleResponse(res);
  },

  async deleteExpense(id: number): Promise<void> {
    const res = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    await handleResponse(res);
  },

  async getFinancialStats(range?: string, start?: string, end?: string): Promise<FinancialStats> {
    const params = new URLSearchParams();
    if (range) params.append('range', range);
    if (start) params.append('start', start);
    if (end) params.append('end', end);
    const url = `/api/stats/financials?${params.toString()}`;
    const res = await fetch(url);
    return handleResponse(res);
  },

  async getRawMaterials(): Promise<RawMaterial[]> {
    const res = await fetch("/api/raw-materials");
    return handleResponse(res);
  },

  async getStockHistory(): Promise<any[]> {
    const res = await fetch("/api/stock-history");
    return handleResponse(res);
  },

  async createRawMaterial(material: Partial<RawMaterial>): Promise<RawMaterial> {
    const res = await fetch("/api/raw-materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(material),
    });
    return handleResponse(res);
  },

  async updateRawMaterial(id: number, updates: Partial<RawMaterial>): Promise<void> {
    const res = await fetch(`/api/raw-materials/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    await handleResponse(res);
  },

  async deleteRawMaterial(id: number): Promise<void> {
    const res = await fetch(`/api/raw-materials/${id}`, { method: "DELETE" });
    await handleResponse(res);
  },

  async getSettings(): Promise<Settings> {
    const res = await fetch("/api/settings");
    return handleResponse(res);
  },

  async updateSetting(key: string, value: string): Promise<void> {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    await handleResponse(res);
  },

  async powerOn(): Promise<any> {
    const res = await fetch("/api/hardware/power-on", { method: "POST" });
    return handleResponse(res);
  },
  
  async login(role: string, password: string): Promise<{ success: boolean, role?: string, error?: string }> {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, password }),
    });
    return handleResponse(res);
  },

  async changePassword(role: string, oldPassword: string, newPassword: string): Promise<{ success: boolean, error?: string }> {
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, oldPassword, newPassword }),
    });
    return handleResponse(res);
  }
};

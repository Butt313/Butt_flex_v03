import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import crypto from "crypto";

const db = new Database("butt_graphics.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT NOT NULL,
    phone_number TEXT,
    width REAL NOT NULL,
    height REAL NOT NULL,
    rate REAL NOT NULL,
    total_amount REAL NOT NULL,
    advance_payment REAL DEFAULT 0,
    discount REAL DEFAULT 0,
    status TEXT DEFAULT 'waitlist', -- waitlist, in_progress, completed, cancelled, closed
    payment_verified INTEGER DEFAULT 0,
    is_outsourced INTEGER DEFAULT 0,
    outsource_cost REAL DEFAULT 0,
    file_url TEXT,
    design_status TEXT DEFAULT 'pending', -- pending, in_design, approved
    material_type TEXT, -- e.g., Vinyl, Flex, Sticker
    is_emergency INTEGER DEFAULT 0,
    design_time_est TEXT,
    print_time_est TEXT,
    design_id TEXT, -- 6-digit design ID
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS users (
    role TEXT PRIMARY KEY,
    password TEXT NOT NULL
  );

  -- Migration for existing databases
  PRAGMA table_info(orders);
`);

// Add columns if they don't exist
const columns = db.prepare("PRAGMA table_info(orders)").all();
const columnNames = columns.map((c: any) => c.name);
if (!columnNames.includes('is_emergency')) db.exec("ALTER TABLE orders ADD COLUMN is_emergency INTEGER DEFAULT 0");
if (!columnNames.includes('design_time_est')) db.exec("ALTER TABLE orders ADD COLUMN design_time_est TEXT");
if (!columnNames.includes('print_time_est')) db.exec("ALTER TABLE orders ADD COLUMN print_time_est TEXT");
if (!columnNames.includes('design_id')) db.exec("ALTER TABLE orders ADD COLUMN design_id TEXT");

// Initialize default passwords if not exists
const roles = ['admin', 'designer', 'printer'];
roles.forEach(role => {
  const user = db.prepare("SELECT * FROM users WHERE role = ?").get(role);
  if (!user) {
    db.prepare("INSERT INTO users (role, password) VALUES (?, ?)").run(role, '123456');
  }
});

db.exec(`
  CREATE TABLE IF NOT EXISTS raw_materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    quantity REAL DEFAULT 0,
    unit TEXT DEFAULT 'ft',
    rate REAL DEFAULT 0,
    supplier_name TEXT,
    min_stock REAL DEFAULT 10,
    last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL, -- raw_material, outdoor, utility, other
    description TEXT,
    amount REAL NOT NULL,
    date DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS stock_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    order_id INTEGER NOT NULL,
    quantity_deducted REAL NOT NULL,
    date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES raw_materials (id),
    FOREIGN KEY (order_id) REFERENCES orders (id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes - Orders
  app.get("/api/orders", (req, res) => {
    const { range, start, end } = req.query;
    let dateFilter = "";
    if (start && end) {
      dateFilter = `WHERE created_at BETWEEN '${start} 00:00:00' AND '${end} 23:59:59'`;
    } else if (range === '1d') {
      dateFilter = "WHERE created_at >= datetime('now', '-1 day')";
    } else if (range === '1w') {
      dateFilter = "WHERE created_at >= datetime('now', '-7 days')";
    } else if (range === '1m') {
      dateFilter = "WHERE created_at >= datetime('now', '-30 days')";
    } else if (range === '1y') {
      dateFilter = "WHERE created_at >= datetime('now', '-1 year')";
    }
    const orders = db.prepare(`SELECT * FROM orders ${dateFilter} ORDER BY created_at DESC`).all();
    res.json(orders);
  });

  // API Routes - Raw Materials
  app.get("/api/raw-materials", (req, res) => {
    const materials = db.prepare("SELECT * FROM raw_materials").all();
    res.json(materials);
  });

  app.post("/api/raw-materials", (req, res) => {
    const { name, quantity, unit, min_stock, rate, supplier_name } = req.body;
    const info = db.prepare(`
      INSERT INTO raw_materials (name, quantity, unit, min_stock, rate, supplier_name)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(name, quantity, unit, min_stock, rate, supplier_name);
    res.json({ id: info.lastInsertRowid, name, quantity, unit, min_stock, rate, supplier_name });
  });

  app.patch("/api/raw-materials/:id", (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    const fields = Object.keys(updates).map(key => `${key} = ?`).join(", ");
    const values = Object.values(updates);
    db.prepare(`UPDATE raw_materials SET ${fields}, last_updated = CURRENT_TIMESTAMP WHERE id = ?`).run(...values, id);
    res.json({ success: true });
  });

  // API Routes - Settings
  app.get("/api/settings", (req, res) => {
    const settings = db.prepare("SELECT * FROM settings").all();
    const settingsObj = settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});
    res.json(settingsObj);
  });

  app.post("/api/settings", (req, res) => {
    const { key, value } = req.body;
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, value);
    res.json({ success: true });
  });
  app.get("/api/expenses", (req, res) => {
    const { range, start, end } = req.query;
    let dateFilter = "";
    if (start && end) {
      dateFilter = `WHERE date BETWEEN '${start} 00:00:00' AND '${end} 23:59:59'`;
    } else if (range === '1d') {
      dateFilter = "WHERE date >= datetime('now', '-1 day')";
    } else if (range === '1w') {
      dateFilter = "WHERE date >= datetime('now', '-7 days')";
    } else if (range === '1m') {
      dateFilter = "WHERE date >= datetime('now', '-30 days')";
    } else if (range === '1y') {
      dateFilter = "WHERE date >= datetime('now', '-1 year')";
    }
    const expenses = db.prepare(`SELECT * FROM expenses ${dateFilter} ORDER BY date DESC`).all();
    res.json(expenses);
  });

  app.post("/api/expenses", (req, res) => {
    const { category, description, amount } = req.body;
    const info = db.prepare(`
      INSERT INTO expenses (category, description, amount)
      VALUES (?, ?, ?)
    `).run(category, description, amount);
    res.json({ id: info.lastInsertRowid, category, description, amount });
  });

  app.delete("/api/expenses/:id", (req, res) => {
    db.prepare("DELETE FROM expenses WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/raw-materials/:id", (req, res) => {
    db.prepare("DELETE FROM raw_materials WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/stock-history", (req, res) => {
    const history = db.prepare(`
      SELECT sh.*, rm.name as material_name, o.customer_name 
      FROM stock_history sh
      JOIN raw_materials rm ON sh.material_id = rm.id
      JOIN orders o ON sh.order_id = o.id
      ORDER BY sh.date DESC
    `).all();
    res.json(history);
  });

  app.get("/api/stats/financials", (req, res) => {
    const { range, start, end } = req.query;
    let dateFilter = "";
    
    if (start && end) {
      dateFilter = `WHERE created_at BETWEEN '${start} 00:00:00' AND '${end} 23:59:59'`;
    } else if (range === '1d') {
      dateFilter = "WHERE created_at >= datetime('now', '-1 day')";
    } else if (range === '1w') {
      dateFilter = "WHERE created_at >= datetime('now', '-7 days')";
    } else if (range === '1m') {
      dateFilter = "WHERE created_at >= datetime('now', '-30 days')";
    } else if (range === '1y') {
      dateFilter = "WHERE created_at >= datetime('now', '-1 year')";
    }

    const expenseDateFilter = dateFilter.replace('created_at', 'date');

    const totalRevenue = db.prepare(`SELECT SUM(total_amount) as total FROM orders ${dateFilter}`).get().total || 0;
    const pendingAmount = db.prepare(`SELECT SUM(total_amount) as total FROM orders ${dateFilter} ${dateFilter ? 'AND' : 'WHERE'} payment_verified = 0`).get().total || 0;
    const totalExpenses = db.prepare(`SELECT SUM(amount) as total FROM expenses ${expenseDateFilter}`).get().total || 0;
    const outsourceExpenses = db.prepare(`SELECT SUM(outsource_cost) as total FROM orders ${dateFilter} ${dateFilter ? 'AND' : 'WHERE'} is_outsourced = 1`).get().total || 0;
    
    const profit = totalRevenue - totalExpenses - outsourceExpenses;

    res.json({
      totalRevenue,
      pendingAmount,
      totalExpenses: totalExpenses + outsourceExpenses,
      profit,
      breakdown: {
        rawMaterials: db.prepare(`SELECT SUM(amount) as total FROM expenses ${expenseDateFilter} ${expenseDateFilter ? 'AND' : 'WHERE'} category = 'raw_material'`).get().total || 0,
        outdoor: db.prepare(`SELECT SUM(amount) as total FROM expenses ${expenseDateFilter} ${expenseDateFilter ? 'AND' : 'WHERE'} category = 'outdoor'`).get().total || 0,
        utility: db.prepare(`SELECT SUM(amount) as total FROM expenses ${expenseDateFilter} ${expenseDateFilter ? 'AND' : 'WHERE'} category = 'utility'`).get().total || 0,
        outsourced: outsourceExpenses
      }
    });
  });

  app.post("/api/orders", (req, res) => {
    const { customer_name, phone_number, width, height, rate, file_url, material_type, advance_payment, discount, is_emergency, design_time_est, print_time_est, design_id } = req.body;
    
    let finalRate = rate;
    if (is_emergency) {
      const emergencyMultiplier = db.prepare("SELECT value FROM settings WHERE key = 'emergency_multiplier'").get()?.value || "1.5";
      finalRate = rate * parseFloat(emergencyMultiplier);
    }

    const total_amount = (width * height * finalRate) - (discount || 0);
    const info = db.prepare(`
      INSERT INTO orders (customer_name, phone_number, width, height, rate, total_amount, advance_payment, discount, file_url, material_type, is_emergency, design_time_est, print_time_est, design_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(customer_name, phone_number, width, height, rate, total_amount, advance_payment || 0, discount || 0, file_url, material_type, is_emergency || 0, design_time_est || '', print_time_est || '', design_id || '');
    
    const newOrder = db.prepare("SELECT * FROM orders WHERE id = ?").get(info.lastInsertRowid);
    res.json(newOrder);
  });

  // Auth Routes
  app.post("/api/auth/login", (req, res) => {
    const { role, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE role = ? AND password = ?").get(role, password);
    if (user) {
      res.json({ success: true, role: user.role });
    } else {
      res.status(401).json({ success: false, error: "Invalid password" });
    }
  });

  app.post("/api/auth/change-password", (req, res) => {
    const { role, oldPassword, newPassword } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE role = ? AND password = ?").get(role, oldPassword);
    if (user) {
      db.prepare("UPDATE users SET password = ? WHERE role = ?").run(newPassword, role);
      res.json({ success: true });
    } else {
      res.status(401).json({ success: false, error: "Invalid current password" });
    }
  });

  app.patch("/api/orders/:id", (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    
    const currentOrder = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
    if (!currentOrder) return res.status(404).json({ error: "Order not found" });

    // Recalculate total if needed
    if (updates.width !== undefined || updates.height !== undefined || updates.rate !== undefined || updates.discount !== undefined || updates.is_emergency !== undefined) {
      const w = updates.width !== undefined ? updates.width : currentOrder.width;
      const h = updates.height !== undefined ? updates.height : currentOrder.height;
      const r = updates.rate !== undefined ? updates.rate : currentOrder.rate;
      const d = updates.discount !== undefined ? updates.discount : currentOrder.discount;
      const isE = updates.is_emergency !== undefined ? updates.is_emergency : currentOrder.is_emergency;
      
      let finalRate = r;
      if (isE) {
        const emergencyMultiplier = db.prepare("SELECT value FROM settings WHERE key = 'emergency_multiplier'").get()?.value || "1.5";
        finalRate = r * parseFloat(emergencyMultiplier);
      }
      
      updates.total_amount = (w * h * finalRate) - d;
    }

    // Auto-transition to waitlist on design approval
    if (updates.design_status === 'approved' && currentOrder.design_status !== 'approved') {
      updates.status = 'waitlist';
    }

    // Check if status is changing to completed
    if (updates.status === 'completed' && currentOrder.status !== 'completed') {
      // Deduct inventory
      const w = updates.width !== undefined ? updates.width : currentOrder.width;
      const h = updates.height !== undefined ? updates.height : currentOrder.height;
      const area = w * h;
      const materialType = updates.material_type !== undefined ? updates.material_type : currentOrder.material_type;
      const material = db.prepare("SELECT * FROM raw_materials WHERE name = ?").get(materialType);
      if (material) {
        db.prepare("UPDATE raw_materials SET quantity = quantity - ? WHERE id = ?").run(area, material.id);
        db.prepare("INSERT INTO stock_history (material_id, order_id, quantity_deducted) VALUES (?, ?, ?)").run(material.id, id, area);
      }
    }

    const fields = Object.keys(updates).map(key => `${key} = ?`).join(", ");
    const values = Object.values(updates);
    
    db.prepare(`UPDATE orders SET ${fields} WHERE id = ?`).run(...values, id);
    const updatedOrder = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
    res.json(updatedOrder);
  });

  app.delete("/api/orders/records/clear", (req, res) => {
    db.prepare("DELETE FROM orders WHERE status IN ('closed', 'cancelled')").run();
    res.json({ success: true });
  });

  app.delete("/api/orders/:id", (req, res) => {
    db.prepare("DELETE FROM orders WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // SwitchBot API Proxy (Simplified for demo, would need real auth headers in production)
  app.post("/api/hardware/power-on", async (req, res) => {
    const token = process.env.SWITCHBOT_TOKEN;
    const secret = process.env.SWITCHBOT_SECRET;
    
    if (!token || !secret) {
      return res.status(400).json({ error: "SwitchBot credentials missing" });
    }

    // This is a simplified version of SwitchBot's signed request
    // In a real app, you'd implement the full signing logic here
    try {
      // Mocking the call for now as we don't have real hardware
      console.log("Powering on devices via SwitchBot...");
      res.json({ status: "success", message: "Power on command sent" });
    } catch (error) {
      res.status(500).json({ error: "Failed to communicate with SwitchBot" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

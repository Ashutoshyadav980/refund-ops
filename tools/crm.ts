import fs from 'fs';
import path from 'path';
import { Customer, Order } from '../types';

const dbPath = path.join(process.cwd(), 'data', 'crm_database.json');

function readDatabase(): Customer[] {
  try {
    const raw = fs.readFileSync(dbPath, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    console.error('Error reading CRM database:', error);
    return [];
  }
}

export async function searchCustomer(query: { email?: string; phone?: string; orderId?: string }): Promise<Customer | null> {
  const db = readDatabase();
  const emailLower = query.email?.toLowerCase().trim();
  const orderIdClean = query.orderId?.toUpperCase().replace('#', '').trim();

  // 1. Try to find by order ID first since it links directly to customer
  if (orderIdClean) {
    const match = db.find(cust => 
      cust.orders.some(o => {
        const oId = o.orderId.toUpperCase().replace('ORD-', '');
        return oId === orderIdClean || o.orderId.toUpperCase() === orderIdClean;
      })
    );
    if (match) return match;
  }

  // 2. Find by email
  if (emailLower) {
    const match = db.find(cust => cust.email.toLowerCase() === emailLower);
    if (match) return match;
  }

  // 3. Find by phone (general phone queries)
  if (query.phone) {
    const phoneClean = query.phone.replace(/[^\d+]/g, '');
    if (phoneClean) {
      const match = db.find(cust => cust.phone.replace(/[^\d+]/g, '') === phoneClean);
      if (match) return match;
    }
  }

  return null;
}

export async function searchOrder(orderId: string): Promise<Order | null> {
  const db = readDatabase();
  const orderIdClean = orderId.toUpperCase().replace('#', '').trim();
  
  for (const customer of db) {
    const order = customer.orders.find(o => {
      const oId = o.orderId.toUpperCase().replace('ORD-', '');
      return oId === orderIdClean || o.orderId.toUpperCase() === orderIdClean;
    });
    if (order) return order;
  }
  return null;
}

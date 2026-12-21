export type PaymentMethod = "qris" | "va" | "cash";
export type OrderStatus = "MENUNGGU_PEMBAYARAN" | "DITERIMA" | "DIPROSES" | "SIAP" | "SELESAI" | "DIBATALKAN";
export type CancelState = "none" | "requested" | "approved" | "rejected";

export interface Canteen {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  image: string;
  rating: number;
  queue_count: number;
  est_minutes: number;
  is_active: number;
  sort_order: number;
  preview?: MenuItem[];
  categories?: Category[];
  menu_count?: number;
}

export interface Category {
  id: number;
  canteen_id: number;
  name: string;
  sort_order: number;
}

export interface MenuItem {
  id: number;
  canteen_id: number;
  category_id: number | null;
  name: string;
  description: string;
  price: number;
  est_minutes: number;
  image: string;
  is_available: number;
  sort_order: number;
  canteen_name?: string;
  canteen_slug?: string;
  category_name?: string;
}

export interface Banner {
  id: number;
  badge: string;
  title: string;
  subtitle: string;
  image: string;
  canteen_id: number | null;
  is_active: number;
  sort_order: number;
  canteen_slug?: string | null;
}

export interface TableRow {
  id: number;
  number: string;
  token: string;
  is_active: number;
}

export interface OrderItem {
  id: number;
  order_id: number;
  menu_id: number | null;
  canteen_id: number;
  canteen_name: string;
  name: string;
  image: string;
  price: number;
  qty: number;
  note: string;
  est_minutes: number;
}

export interface OrderBill {
  id: number;
  order_id: number;
  canteen_id: number;
  canteen_name: string;
  queue_no: number;
  subtotal: number;
  token: string;
  cash_status: "belum" | "lunas";
  paid_at: string | null;
}

export interface OrderEvent {
  id: number;
  order_id: number;
  status: string;
  label: string;
  created_at: string;
}

export interface Order {
  id: number;
  code: string;
  table_id: number | null;
  table_number: string;
  table_canteen_id: number | null;
  payment_method: PaymentMethod;
  payment_status: "menunggu" | "lunas" | "gagal" | "batal";
  status: OrderStatus;
  total: number;
  queue_no: number;
  cancel_state: CancelState;
  rating: number | null;
  rating_note: string;
  created_at: string;
  updated_at: string;
  payment_expires_at: string | null;
  items: OrderItem[];
  bills: OrderBill[];
  events: OrderEvent[];
}

export interface CartLine {
  menuId: number;
  qty: number;
  note?: string;
}

export const STATUS_LABEL: Record<string, string> = {
  MENUNGGU_PEMBAYARAN: "Menunggu Pembayaran",
  DITERIMA: "Diterima",
  DIPROSES: "Diproses",
  SIAP: "Siap",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
  PEMBAYARAN_GAGAL: "Pembayaran Gagal",
};

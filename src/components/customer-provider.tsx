"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { MenuItem, PaymentMethod } from "@/lib/types";

export interface CartItem {
  menuId: number;
  qty: number;
  note: string;
  name: string;
  price: number;
  image: string;
  canteen_id: number;
  canteen_name: string;
  canteen_slug: string;
  est_minutes: number;
  category_name?: string;
}

export interface TableSession {
  id: number;
  number: string;
  token: string;
}

interface CustomerContextValue {
  ready: boolean;
  cart: CartItem[];
  table: TableSession | null;
  paymentMethod: PaymentMethod;
  orderIds: number[];
  addItem: (menu: MenuItem, qty?: number, note?: string) => void;
  changeQty: (menuId: number, note: string, delta: number) => void;
  setNote: (menuId: number, oldNote: string, newNote: string) => void;
  removeItem: (menuId: number, note: string) => void;
  clearCart: () => void;
  setTable: (table: TableSession | null) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  addOrderId: (id: number) => void;
  cartCount: number;
  cartTotal: number;
  notify: (message: string) => void;
}

const CustomerContext = createContext<CustomerContextValue | null>(null);

const LS_KEY = "sukantin_customer_v1";

export function CustomerProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [table, setTableState] = useState<TableSession | null>(null);
  const [paymentMethod, setPaymentMethodState] = useState<PaymentMethod>("qris");
  const [orderIds, setOrderIds] = useState<number[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (Array.isArray(data.cart)) setCart(data.cart);
        if (data.table && typeof data.table.id === "number" && typeof data.table.number === "string" && typeof data.table.token === "string") {
          setTableState({ id: data.table.id, number: data.table.number, token: data.table.token });
        }
        if (["qris", "va", "cash"].includes(data.paymentMethod)) setPaymentMethodState(data.paymentMethod);
        if (Array.isArray(data.orderIds)) setOrderIds(data.orderIds.map(Number).filter((n: number) => Number.isFinite(n)));
      }
    } catch {
      // ignore corrupted storage
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(LS_KEY, JSON.stringify({ cart, table, paymentMethod, orderIds }));
  }, [ready, cart, table, paymentMethod, orderIds]);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const addItem = useCallback((menu: MenuItem, qty = 1, note = "") => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.menuId === menu.id && c.note === note);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: Math.min(99, copy[idx].qty + qty) };
        return copy;
      }
      return [
        ...prev,
        {
          menuId: menu.id,
          qty,
          note,
          name: menu.name,
          price: menu.price,
          image: menu.image,
          canteen_id: menu.canteen_id,
          canteen_name: menu.canteen_name || "",
          canteen_slug: menu.canteen_slug || "",
          est_minutes: menu.est_minutes,
          category_name: menu.category_name || "",
        },
      ];
    });
  }, []);

  const changeQty = useCallback((menuId: number, note: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menuId === menuId && c.note === note ? { ...c, qty: Math.max(0, Math.min(99, c.qty + delta)) } : c))
        .filter((c) => c.qty > 0)
    );
  }, []);

  const removeItem = useCallback((menuId: number, note: string) => {
    setCart((prev) => prev.filter((c) => !(c.menuId === menuId && c.note === note)));
  }, []);

  const setNote = useCallback((menuId: number, oldNote: string, newNote: string) => {
    const clean = newNote.trim().slice(0, 120);
    setCart((prev) => prev.map((c) => (c.menuId === menuId && c.note === oldNote ? { ...c, note: clean } : c)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);
  const setTable = useCallback((t: TableSession | null) => setTableState(t), []);
  const setPaymentMethod = useCallback((m: PaymentMethod) => setPaymentMethodState(m), []);
  const addOrderId = useCallback((id: number) => {
    setOrderIds((prev) => (prev.includes(id) ? prev : [id, ...prev].slice(0, 40)));
  }, []);

  const value = useMemo<CustomerContextValue>(() => {
    const cartCount = cart.reduce((s, c) => s + c.qty, 0);
    const cartTotal = cart.reduce((s, c) => s + c.qty * c.price, 0);
    return {
      ready,
      cart,
      table,
      paymentMethod,
      orderIds,
      addItem,
      changeQty,
      setNote,
      removeItem,
      clearCart,
      setTable,
      setPaymentMethod,
      addOrderId,
      cartCount,
      cartTotal,
      notify,
    };
  }, [ready, cart, table, paymentMethod, orderIds, addItem, changeQty, setNote, removeItem, clearCart, setTable, setPaymentMethod, addOrderId, notify]);

  return (
    <CustomerContext.Provider value={value}>
      {children}
      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex justify-center px-6 md:bottom-16">
          <div className="animate-pop max-w-[320px] rounded-2xl bg-dark px-4 py-2.5 text-center text-[12px] font-semibold text-white shadow-xl">
            {toast}
          </div>
        </div>
      ) : null}
    </CustomerContext.Provider>
  );
}

export function useCustomer(): CustomerContextValue {
  const ctx = useContext(CustomerContext);
  if (!ctx) throw new Error("useCustomer must be used inside CustomerProvider");
  return ctx;
}

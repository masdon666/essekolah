import type { Timestamp } from "firebase/firestore";

export type Product = {
  id: string;
  name: string;
  price: number;
};

export type DailySale = {
  id: string;
  created_at: Timestamp | null;
  product_name: string;
  product_id?: string;
  price?: number;
  qty: number;
  total: number;
};

export type Expense = {
  id: string;
  created_at: Timestamp | null;
  item: string;
  qty: number;
  biaya: number;
  total: number;
};

export type DailyReport = {
  id: string;
  date: Timestamp | null;
  createdAt: Timestamp | null;
  created_at?: Timestamp | null;
  modalAwal: number;
  omzet: number;
  pengeluaran: number;
  labaBersih: number;
  laba_bersih?: number;
  sisaUang: number;
  topMenu: string;
  top_menu?: string;
  totalCup: number;
};

export type DailyState = {
  modalAwal: number;
};

export type DashboardSummary = {
  modalAwal: number;
  omzet: number;
  pengeluaran: number;
  labaBersih: number;
  sisaUang: number;
  totalCup: number;
  topMenu: string;
};

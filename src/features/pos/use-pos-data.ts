"use client";

import { useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import { ensureAnonymousSession } from "@/lib/firebase/auth";
import { getFirebaseAnalytics } from "@/lib/firebase/config";
import {
  listenDailySales,
  listenDailyState,
  listenExpenses,
  listenProducts,
  listenReports,
} from "@/lib/firestore/pos-service";
import type { DailyReport, DailySale, DashboardSummary, Expense, Product } from "@/types/pos";

export function usePosData() {
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<DailySale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [modalAwal, setModalAwal] = useState(150000);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getFirebaseAnalytics();

    const unsubAuth = ensureAnonymousSession(
      (currentUser) => {
        setUser(currentUser);
        setLoading(false);
      },
      setError,
    );

    return () => {
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    const unsubProducts = listenProducts(setProducts, setError);
    const unsubSales = listenDailySales(setSales, setError);
    const unsubExpenses = listenExpenses(setExpenses, setError);
    const unsubReports = listenReports(setReports, setError);
    const unsubDailyState = listenDailyState((state) => setModalAwal(state.modalAwal), setError);

    return () => {
      unsubProducts();
      unsubSales();
      unsubExpenses();
      unsubReports();
      unsubDailyState();
    };
  }, [user]);

  const saleQtyByProduct = useMemo(
    () =>
      sales.reduce<Record<string, number>>((acc, sale) => {
        if (sale.product_id) {
          acc[sale.product_id] = sale.qty;
        }
        return acc;
      }, {}),
    [sales],
  );

  const totalPengeluaran = useMemo(() => {
    return expenses.reduce((acc, item) => acc + item.total, 0);
  }, [expenses]);

  const summary = useMemo<DashboardSummary>(() => {
    const omzet = sales.reduce((total, sale) => total + sale.total, 0);
    const totalCup = sales.reduce((total, sale) => total + sale.qty, 0);
    const topSale = [...sales].sort((a, b) => b.qty - a.qty)[0];

    return {
      modalAwal,
      omzet,
      pengeluaran: totalPengeluaran,
      labaBersih: omzet - totalPengeluaran,
      sisaUang: modalAwal + omzet - totalPengeluaran,
      totalCup,
      topMenu: topSale && topSale.qty > 0 ? topSale.product_name : "-",
    };
  }, [modalAwal, sales, totalPengeluaran]);

  const chartData = useMemo(
    () =>
      sales.map((sale) => ({
        name: sale.product_name,
        qty: sale.qty,
        omzet: sale.total,
      })),
    [sales],
  );

  return {
    user,
    products,
    sales,
    expenses,
    reports,
    modalAwal,
    saleQtyByProduct,
    summary,
    chartData,
    loading,
    error,
    clearError: () => setError(null),
  };
}

"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Download,
  Loader2,
  Minus,
  Plus,
  ReceiptText,
  RefreshCcw,
  Trash2,
  WalletCards,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  deleteExpense,
  incrementSaleQty,
  resetDaily,
  seedDefaultProducts,
  setModalAwal,
  setSaleQty,
} from "@/lib/firestore/pos-service";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { usePosData } from "@/features/pos/use-pos-data";
import type { Product } from "@/types/pos";

type PendingAction = string | null;

export default function Home() {
  const {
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
    clearError,
  } = usePosData();
  const [expenseItem, setExpenseItem] = useState("");
  const [expenseQty, setExpenseQty] = useState(1);
  const [expenseCost, setExpenseCost] = useState(0);
  const [modalInput, setModalInput] = useState(150000);
  const [pending, setPending] = useState<PendingAction>(null);
  const [loadingExpense, setLoadingExpense] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const autoSeedStarted = useRef(false);

  const toastActions = {
    success: (message: string) => setToast({ type: "success", message }),
    error: (message: string) => setToast({ type: "error", message }),
  };

  const expensePreview = expenseQty * expenseCost;

  const dailyReportRows = useMemo(
    () =>
      reports.slice(0, 5).map((report) => ({
        ...report,
        displayDate: report.createdAt?.toDate
          ? formatDateTime(report.createdAt.toDate())
          : report.date?.toDate
            ? formatDateTime(report.date.toDate())
            : "Baru saja",
      })),
    [reports],
  );

  useEffect(() => {
    setModalInput(modalAwal);
  }, [modalAwal]);

  useEffect(() => {
    if (!user || loading || products.length > 0 || autoSeedStarted.current) {
      return;
    }

    autoSeedStarted.current = true;
    setPending("seed");
    setActionError(null);

    void seedDefaultProducts()
      .catch((err) => {
        setActionError(err instanceof Error ? err.message : "Gagal menyinkronkan menu.");
      })
      .finally(() => {
        setPending(null);
      });
  }, [loading, products.length, user]);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timer = window.setTimeout(() => {
      setToast(null);
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [toast]);


  async function runAction(actionName: string, action: () => Promise<void>) {
    setPending(actionName);
    setActionError(null);

    try {
      await action();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Aksi gagal diproses.");
    } finally {
      setPending(null);
    }
  }

  function updateSale(product: Product, nextQty: number) {
    void runAction(`sale-${product.id}`, () => setSaleQty(product, Math.max(0, nextQty)));
  }

  function changeSale(product: Product, delta: number) {
    const currentQty = saleQtyByProduct[product.id] ?? 0;
    void runAction(`sale-${product.id}`, () => incrementSaleQty(product, delta, currentQty));
  }

  async function handleAddExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(null);
    setLoadingExpense(true);

    try {
      if (!expenseItem.trim()) {
        toastActions.error("Item wajib diisi");
        return;
      }

      if (expenseQty < 1) {
        toastActions.error("Qty minimal 1");
        return;
      }

      if (expenseCost <= 0) {
        toastActions.error("Biaya harus lebih dari 0");
        return;
      }

      if (!db) {
        throw new Error("Firebase belum terkonfigurasi.");
      }

      const total = expenseQty * expenseCost;

      await addDoc(collection(db, "expenses"), {
        item: expenseItem.trim(),
        qty: expenseQty,
        biaya: expenseCost,
        total,
        created_at: serverTimestamp(),
      });

      setExpenseItem("");
      setExpenseQty(1);
      setExpenseCost(0);
      toastActions.success("Pengeluaran berhasil ditambahkan");
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : "Gagal menambahkan pengeluaran.";
      setActionError(message);
      toastActions.error("Gagal menambahkan pengeluaran");
    } finally {
      setLoadingExpense(false);
    }
  }

  function submitModalAwal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (modalInput < 0) {
      setActionError("Modal awal tidak boleh minus.");
      return;
    }

    void runAction("modal", () => setModalAwal(modalInput));
  }

  function handleReset() {
    const approved = window.confirm("Simpan laporan harian dan kosongkan transaksi aktif?");
    if (!approved) {
      return;
    }

    void runAction("reset", () =>
      resetDaily({
        modalAwal: summary.modalAwal,
        omzet: summary.omzet,
        pengeluaran: summary.pengeluaran,
        labaBersih: summary.labaBersih,
        sisaUang: summary.sisaUang,
        topMenu: summary.topMenu,
        totalCup: summary.totalCup,
      }),
    );
  }

  async function exportPdf() {
    const { default: jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    const generatedAt = formatDateTime(new Date());

    doc.setTextColor(24, 24, 27);
    doc.setFontSize(18);
    doc.text("Laporan Harian POS Minuman", 14, 18);
    doc.setFontSize(10);
    doc.text(`Dibuat: ${generatedAt}`, 14, 26);

    doc.setFontSize(12);
    doc.text(`Modal Awal: ${formatCurrency(summary.modalAwal)}`, 14, 42);
    doc.text(`Omzet: ${formatCurrency(summary.omzet)}`, 14, 50);
    doc.text(`Pengeluaran: ${formatCurrency(summary.pengeluaran)}`, 14, 58);
    doc.text(`Laba Bersih: ${formatCurrency(summary.labaBersih)}`, 14, 66);
    doc.text(`Sisa Uang: ${formatCurrency(summary.sisaUang)}`, 14, 74);
    doc.text(`Menu Terlaris: ${summary.topMenu}`, 14, 82);
    doc.text(`Total Cup: ${summary.totalCup}`, 14, 90);

    let y = 106;
    doc.setFontSize(13);
    doc.text("Penjualan", 14, y);
    y += 8;
    doc.setFontSize(10);
    sales.forEach((sale) => {
      doc.text(`${sale.product_name} - ${sale.qty} x ${formatCurrency(sale.price ?? 0)} = ${formatCurrency(sale.total)}`, 14, y);
      y += 7;
    });

    y += 6;
    doc.setFontSize(13);
    doc.text("Pengeluaran", 14, y);
    y += 8;
    doc.setFontSize(10);
    expenses.forEach((expense) => {
      doc.text(`${expense.item} - ${expense.qty} x ${formatCurrency(expense.biaya)} = ${formatCurrency(expense.total)}`, 14, y);
      y += 7;
    });

    doc.save(`laporan-pos-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  const visibleError = actionError ?? error;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <header className="sticky top-0 z-20 -mx-4 border-b border-zinc-800 bg-zinc-950/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-500 text-zinc-950">
                  <WalletCards size={20} />
                </div>
                <div>
                  <h1 className="text-lg font-bold leading-tight">POS Minuman</h1>
                  <p className="text-xs text-zinc-400">{user ? "Firebase realtime aktif" : "Menghubungkan Firebase"}</p>
                </div>
              </div>
            </div>
            <Button
              aria-label="Export PDF"
              disabled={pending === "pdf"}
              size="icon"
              title="Export PDF"
              onClick={() => void runAction("pdf", exportPdf)}
            >
              {pending === "pdf" ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} />}
            </Button>
          </div>
        </header>

        {visibleError ? (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">
            <span>{visibleError}</span>
            <button className="font-semibold text-red-200" onClick={() => (clearError(), setActionError(null))}>
              Tutup
            </button>
          </div>
        ) : null}

        {toast ? (
          <div
            className={`fixed right-4 top-24 z-50 w-full max-w-sm rounded-xl border px-4 py-3 text-sm shadow-xl transition duration-200 ${
              toast.type === "success"
                ? "border-emerald-500/30 bg-emerald-600/95 text-emerald-50"
                : "border-red-500/30 bg-red-600/95 text-red-50"
            }`}
            role="status"
            aria-live="polite"
          >
            {toast.message}
          </div>
        ) : null}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <Metric title="Modal Awal" value={formatCurrency(summary.modalAwal)} />
          <Metric title="Total Omzet" value={formatCurrency(summary.omzet)} />
          <Metric title="Total Pengeluaran" value={formatCurrency(summary.pengeluaran)} tone="muted" />
          <Metric title="Laba Bersih" value={formatCurrency(summary.labaBersih)} tone={summary.labaBersih < 0 ? "danger" : "profit"} />
          <Metric title="Sisa Uang" value={formatCurrency(summary.sisaUang)} tone={summary.sisaUang < 0 ? "danger" : "profit"} />
          <Metric title="Menu Terlaris" value={summary.topMenu} />
        </section>

        <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <section className="flex flex-col gap-4">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Input Qty Penjualan</CardTitle>
                  <p className="text-xs text-zinc-500">Total tersimpan realtime ke Firestore.</p>
                </div>
                <Button
                  disabled={pending === "seed" || loading}
                  size="sm"
                  variant="outline"
                  onClick={() => void runAction("seed", seedDefaultProducts)}
                >
                  {pending === "seed" ? <Loader2 className="animate-spin" size={14} /> : <Plus size={14} />}
                  Sinkron Menu
                </Button>
              </CardHeader>
              <CardContent>
                {loading ? <LoadingRows /> : null}
                {!loading && products.length === 0 ? (
                  <EmptyState title="Belum ada menu" description="Tekan Sinkron Menu untuk mengisi daftar menu minuman." />
                ) : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  {products.map((product) => {
                    const qty = saleQtyByProduct[product.id] ?? 0;
                    const isPending = pending === `sale-${product.id}`;

                    return (
                      <article key={product.id} className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h2 className="text-sm font-semibold">{product.name}</h2>
                            <p className="text-xs text-zinc-400">{formatCurrency(product.price)}</p>
                          </div>
                          <Badge>{formatCurrency(product.price * qty)}</Badge>
                        </div>
                        <div className="mt-4 grid grid-cols-[40px_1fr_40px] items-center gap-2">
                          <Button
                            aria-label={`Kurangi ${product.name}`}
                            disabled={isPending || qty === 0}
                            size="icon"
                            variant="secondary"
                            onClick={() => changeSale(product, -1)}
                          >
                            <Minus size={16} />
                          </Button>
                          <Input
                            aria-label={`Qty ${product.name}`}
                            min={0}
                            inputMode="numeric"
                            type="number"
                            value={qty}
                            onChange={(event) => updateSale(product, Number(event.target.value))}
                          />
                          <Button
                            aria-label={`Tambah ${product.name}`}
                            disabled={isPending}
                            size="icon"
                            onClick={() => changeSale(product, 1)}
                          >
                            {isPending ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Grafik Penjualan</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  {chartData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                        <CartesianGrid stroke="#27272a" vertical={false} />
                        <XAxis dataKey="name" stroke="#a1a1aa" tickLine={false} axisLine={false} fontSize={11} />
                        <YAxis stroke="#a1a1aa" tickLine={false} axisLine={false} fontSize={11} />
                        <Tooltip
                          cursor={{ fill: "rgba(249, 115, 22, 0.08)" }}
                          contentStyle={{
                            background: "#09090b",
                            border: "1px solid #27272a",
                            borderRadius: 8,
                            color: "#fafafa",
                          }}
                        />
                        <Bar dataKey="qty" fill="#fb923c" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title="Belum ada grafik" description="Input qty penjualan untuk melihat menu terjual." />
                  )}
                </div>
              </CardContent>
            </Card>
          </section>

          <aside className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Modal Awal</CardTitle>
                <p className="text-xs text-zinc-500">Default Rp 150.000 dan tersimpan realtime.</p>
              </CardHeader>
              <CardContent>
                <form className="grid gap-3" onSubmit={submitModalAwal}>
                  <Input
                    aria-label="Modal awal harian"
                    min={0}
                    type="number"
                    value={modalInput}
                    onChange={(event) => setModalInput(Number(event.target.value))}
                  />
                  <div className="flex items-center justify-between rounded-lg border border-orange-400/20 bg-orange-400/10 px-3 py-2 text-sm">
                    <span className="text-orange-100">Modal aktif</span>
                    <strong>{formatCurrency(summary.modalAwal)}</strong>
                  </div>
                  <Button disabled={pending === "modal"} type="submit" variant="outline">
                    {pending === "modal" ? <Loader2 className="animate-spin" size={16} /> : <WalletCards size={16} />}
                    Simpan Modal
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Pengeluaran Harian</CardTitle>
                <p className="text-xs text-zinc-500">Total realtime: {formatCurrency(summary.pengeluaran)}</p>
              </CardHeader>
              <CardContent>
                <form className="grid gap-3" onSubmit={handleAddExpense}>
                  <Input placeholder="Item, contoh: Es batu" value={expenseItem} onChange={(event) => setExpenseItem(event.target.value)} />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      aria-label="Qty pengeluaran"
                      min={1}
                      type="number"
                      value={expenseQty}
                      onChange={(event) => setExpenseQty(Number(event.target.value))}
                    />
                    <Input
                      aria-label="Biaya pengeluaran"
                      min={0}
                      type="number"
                      value={expenseCost}
                      onChange={(event) => setExpenseCost(Number(event.target.value))}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm">
                    <span className="text-zinc-400">Total</span>
                    <strong>{formatCurrency(expensePreview)}</strong>
                  </div>
                  <Button disabled={loadingExpense} type="submit">
                    {loadingExpense ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
                    Tambah Pengeluaran
                  </Button>
                </form>
                <div className="mt-4 space-y-2">
                  {expenses.map((expense) => (
                    <div key={expense.id} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{expense.item}</p>
                        <p className="text-xs text-zinc-500">
                          {expense.qty} x {formatCurrency(expense.biaya)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{formatCurrency(expense.total)}</span>
                        <Button
                          aria-label={`Hapus ${expense.item}`}
                          size="icon"
                          variant="ghost"
                          onClick={() => void runAction(`expense-${expense.id}`, () => deleteExpense(expense.id))}
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Reset Harian</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <SummaryPill label="Cup" value={String(summary.totalCup)} />
                  <SummaryPill label="Top" value={summary.topMenu} />
                  <SummaryPill label="Sisa" value={formatCurrency(summary.sisaUang)} />
                  <SummaryPill label="Laba" value={formatCurrency(summary.labaBersih)} />
                </div>
                <Button className="w-full" disabled={pending === "reset"} variant="danger" onClick={handleReset}>
                  {pending === "reset" ? <Loader2 className="animate-spin" size={16} /> : <RefreshCcw size={16} />}
                  Simpan & Reset
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center gap-2">
                <ReceiptText size={18} className="text-orange-300" />
                <CardTitle>Riwayat Reset</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {dailyReportRows.length ? (
                    dailyReportRows.map((report) => (
                      <div key={report.id} className="rounded-lg border border-zinc-800 p-3">
                        <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                          <span>{report.displayDate}</span>
                          <span>{report.topMenu}</span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                          <span>Modal {formatCurrency(report.modalAwal)}</span>
                          <span>{formatCurrency(report.omzet)}</span>
                          <span>Keluar {formatCurrency(report.pengeluaran)}</span>
                          <strong>{formatCurrency(report.labaBersih)}</strong>
                          <span>Cup {report.totalCup}</span>
                          <strong>Sisa {formatCurrency(report.sisaUang)}</strong>
                        </div>
                      </div>
                    ))
                  ) : (
                    <EmptyState title="Belum ada riwayat" description="Riwayat muncul setelah reset harian pertama." />
                  )}
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>
      </section>
    </main>
  );
}

function Metric({ title, value, tone = "default" }: { title: string; value: string; tone?: "default" | "muted" | "profit" | "danger" }) {
  const toneClass = {
    default: "text-zinc-50",
    muted: "text-zinc-200",
    profit: "text-emerald-300",
    danger: "text-red-300",
  }[tone];

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
      <p className="text-xs text-zinc-500">{title}</p>
      <p className={`mt-2 min-h-7 break-words text-lg font-bold leading-tight ${toneClass}`}>{value}</p>
    </div>
  );
}

function SummaryPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold">{value}</p>
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-28 flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800 p-4 text-center">
      <p className="text-sm font-semibold text-zinc-300">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-zinc-500">{description}</p>
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="h-32 animate-pulse rounded-lg border border-zinc-800 bg-zinc-900/60" />
      ))}
    </div>
  );
}

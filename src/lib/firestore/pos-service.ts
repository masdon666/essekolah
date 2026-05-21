import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
  type FirestoreError,
  type QuerySnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import type { DailyReport, DailySale, DailyState, Expense, Product } from "@/types/pos";

type SnapshotHandler<T> = (items: T[]) => void;
type ErrorHandler = (message: string) => void;

export const DEFAULT_MODAL_AWAL = 150000;

const DEFAULT_PRODUCTS = [
  { id: "es-teh-ori-1000", name: "Es Teh Ori 1000", price: 1000 },
  { id: "es-teh-ori-2000", name: "Es Teh Ori 2000", price: 2000 },
  { id: "es-teh-ori-3000", name: "Es Teh Ori 3000", price: 3000 },
  { id: "matcha", name: "Matcha", price: 5000 },
  { id: "teh-susu", name: "Teh Susu", price: 5000 },
  { id: "nutrisari", name: "Nutrisari", price: 3000 },
  { id: "gday-latte", name: "Gday Latte", price: 5000 },
  { id: "gday-coolin", name: "Gday Coolin", price: 5000 },
  { id: "drink-bengbeng", name: "Drink Bengbeng", price: 5000 },
  { id: "pink-lava", name: "Pink Lava", price: 5000 },
  { id: "americano", name: "Americano", price: 5000 },
  { id: "kopi-gula-aren", name: "Kopi Gula Aren", price: 5000 },
];

function requireDb() {
  if (!db) {
    throw new Error("Konfigurasi Firebase belum lengkap. Isi NEXT_PUBLIC_FIREBASE_* di .env.local.");
  }

  return db;
}

function guardedListener<T>(onNext: SnapshotHandler<T>, onError: ErrorHandler) {
  onNext([]);
  onError("Konfigurasi Firebase belum lengkap. Isi NEXT_PUBLIC_FIREBASE_* di .env.local.");
  return () => undefined;
}

function mapSnapshot<T>(
  snapshot: QuerySnapshot,
  mapper: (id: string, data: Record<string, unknown>) => T,
) {
  return snapshot.docs.map((item) => mapper(item.id, item.data()));
}

function handleError(error: FirestoreError, onError: ErrorHandler) {
  onError(error.message || "Gagal membaca data Firestore.");
}

export function listenProducts(onNext: SnapshotHandler<Product>, onError: ErrorHandler) {
  if (!db) {
    return guardedListener(onNext, onError);
  }

  const productsRef = collection(db, "products");

  return onSnapshot(
    query(productsRef, orderBy("sort_order", "asc")),
    (snapshot) =>
      onNext(
        mapSnapshot(snapshot, (id, data) => ({
          id,
          name: String(data.name ?? ""),
          price: Number(data.price ?? 0),
        })),
      ),
    (error) => handleError(error, onError),
  );
}

export function listenDailyState(onNext: (state: DailyState) => void, onError: ErrorHandler) {
  if (!db) {
    onNext({ modalAwal: DEFAULT_MODAL_AWAL });
    onError("Konfigurasi Firebase belum lengkap. Isi NEXT_PUBLIC_FIREBASE_* di .env.local.");
    return () => undefined;
  }

  const stateDoc = doc(db, "daily_state", "current");

  return onSnapshot(
    stateDoc,
    (snapshot) => {
      if (!snapshot.exists()) {
        onNext({ modalAwal: DEFAULT_MODAL_AWAL });
        void setDoc(stateDoc, {
          modalAwal: DEFAULT_MODAL_AWAL,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      }

      onNext({ modalAwal: Number(snapshot.data().modalAwal ?? DEFAULT_MODAL_AWAL) });
    },
    (error) => handleError(error, onError),
  );
}

export function listenDailySales(onNext: SnapshotHandler<DailySale>, onError: ErrorHandler) {
  if (!db) {
    return guardedListener(onNext, onError);
  }

  const salesRef = collection(db, "daily_sales");

  return onSnapshot(
    query(salesRef, orderBy("created_at", "asc")),
    (snapshot) =>
      onNext(
        mapSnapshot(snapshot, (id, data) => ({
          id,
          created_at: (data.created_at as DailySale["created_at"]) ?? null,
          product_id: typeof data.product_id === "string" ? data.product_id : undefined,
          product_name: String(data.product_name ?? ""),
          price: Number(data.price ?? 0),
          qty: Number(data.qty ?? 0),
          total: Number(data.total ?? 0),
        })),
      ),
    (error) => handleError(error, onError),
  );
}

export function listenExpenses(onNext: SnapshotHandler<Expense>, onError: ErrorHandler) {
  if (!db) {
    return guardedListener(onNext, onError);
  }

  const expensesRef = collection(db, "expenses");

  return onSnapshot(
    query(expensesRef, orderBy("created_at", "desc")),
    (snapshot) =>
      onNext(
        mapSnapshot(snapshot, (id, data) => ({
          id,
          created_at: (data.created_at as Expense["created_at"]) ?? null,
          item: String(data.item ?? ""),
          qty: Number(data.qty ?? 0),
          biaya: Number(data.biaya ?? 0),
          total: Number(data.total ?? 0),
        })),
      ),
    (error) => handleError(error, onError),
  );
}

export function listenReports(onNext: SnapshotHandler<DailyReport>, onError: ErrorHandler) {
  if (!db) {
    return guardedListener(onNext, onError);
  }

  const reportsRef = collection(db, "daily_reports");

  return onSnapshot(
    query(reportsRef, orderBy("createdAt", "desc")),
    (snapshot) =>
      onNext(
        mapSnapshot(snapshot, (id, data) => ({
          id,
          date: (data.date as DailyReport["date"]) ?? (data.created_at as DailyReport["date"]) ?? null,
          createdAt: (data.createdAt as DailyReport["createdAt"]) ?? (data.created_at as DailyReport["createdAt"]) ?? null,
          created_at: (data.created_at as DailyReport["created_at"]) ?? null,
          modalAwal: Number(data.modalAwal ?? 0),
          omzet: Number(data.omzet ?? 0),
          pengeluaran: Number(data.pengeluaran ?? 0),
          labaBersih: Number(data.labaBersih ?? data.laba_bersih ?? 0),
          laba_bersih: Number(data.laba_bersih ?? data.labaBersih ?? 0),
          sisaUang: Number(data.sisaUang ?? 0),
          topMenu: String(data.topMenu ?? data.top_menu ?? "-"),
          top_menu: String(data.top_menu ?? data.topMenu ?? "-"),
          totalCup: Number(data.totalCup ?? 0),
        })),
      ),
    (error) => handleError(error, onError),
  );
}

export async function seedDefaultProducts() {
  const firestore = requireDb();
  const productsRef = collection(firestore, "products");
  const batch = writeBatch(firestore);

  DEFAULT_PRODUCTS.forEach((product, index) => {
    batch.set(doc(productsRef, product.id), {
      name: product.name,
      price: product.price,
      sort_order: index,
    });
  });

  await batch.commit();
}

export async function setModalAwal(modalAwal: number) {
  const firestore = requireDb();

  await setDoc(
    doc(firestore, "daily_state", "current"),
    {
      modalAwal,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function setSaleQty(product: Product, qty: number) {
  const firestore = requireDb();
  const saleDoc = doc(firestore, "daily_sales", product.id);

  if (qty <= 0) {
    await deleteDoc(saleDoc);
    return;
  }

  await setDoc(
    saleDoc,
    {
      created_at: serverTimestamp(),
      product_id: product.id,
      product_name: product.name,
      price: product.price,
      qty,
      total: product.price * qty,
    },
    { merge: true },
  );
}

export async function incrementSaleQty(product: Product, delta: number, currentQty: number) {
  const nextQty = Math.max(0, currentQty + delta);
  await setSaleQty(product, nextQty);
}

export async function addExpense(item: string, qty: number, biaya: number) {
  const firestore = requireDb();
  const expensesRef = collection(firestore, "expenses");

  await addDoc(expensesRef, {
    created_at: serverTimestamp(),
    item,
    qty,
    biaya,
    total: qty * biaya,
  });
}

export async function deleteExpense(id: string) {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, "expenses", id));
}

export async function resetDaily(report: {
  modalAwal: number;
  omzet: number;
  pengeluaran: number;
  labaBersih: number;
  sisaUang: number;
  topMenu: string;
  totalCup: number;
}) {
  const firestore = requireDb();
  const reportsRef = collection(firestore, "daily_reports");
  const salesRef = collection(firestore, "daily_sales");
  const expensesRef = collection(firestore, "expenses");

  await runTransaction(firestore, async (transaction) => {
    transaction.set(doc(reportsRef), {
      date: serverTimestamp(),
      createdAt: serverTimestamp(),
      ...report,
    });
  });

  const [salesSnapshot, expensesSnapshot] = await Promise.all([getDocs(salesRef), getDocs(expensesRef)]);
  const batch = writeBatch(firestore);

  salesSnapshot.docs.forEach((sale) => batch.delete(sale.ref));
  expensesSnapshot.docs.forEach((expense) => batch.delete(expense.ref));

  await batch.commit();
}

export async function bumpProductPrice(productId: string, amount: number) {
  const firestore = requireDb();
  await setDoc(doc(firestore, "products", productId), { price: increment(amount) }, { merge: true });
}

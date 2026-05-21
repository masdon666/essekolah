import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

console.log({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});

import { addDoc, collection, getDocs } from "firebase/firestore";

const { db } = await import("../src/lib/firebase/config");

type SeedProduct = {
  name: string;
  price: number;
};

const products: SeedProduct[] = [
  { name: "Es Teh Ori 1000", price: 1000 },
  { name: "Es Teh Ori 2000", price: 2000 },
  { name: "Es Teh Ori 3000", price: 3000 },
  { name: "Matcha", price: 5000 },
  { name: "Teh Susu", price: 5000 },
  { name: "Nutrisari", price: 3000 },
  { name: "Gday Latte", price: 5000 },
  { name: "Gday Coolin", price: 5000 },
  { name: "Drink Bengbeng", price: 5000 },
  { name: "Pink Lava", price: 5000 },
  { name: "Americano", price: 5000 },
  { name: "Kopi Gula Aren", price: 5000 },
];

async function seedProducts() {
  if (!db) {
    throw new Error("Firebase belum terkonfigurasi. Pastikan .env.local berisi variabel NEXT_PUBLIC_FIREBASE_*");
  }

  const productsCollection = collection(db, "products");
  const existingSnapshot = await getDocs(productsCollection);
  const existingNames = new Set(
    existingSnapshot.docs.map((document) => String(document.data().name ?? "").toLowerCase()),
  );

  const missingProducts = products.filter((product) => !existingNames.has(product.name.toLowerCase()));

  if (missingProducts.length === 0) {
    console.log("Semua produk sudah ada di koleksi 'products'. Tidak ada yang di-seed.");
    return;
  }

  await Promise.all(
    missingProducts.map(async (product) => {
      const docRef = await addDoc(productsCollection, {
        name: product.name,
        price: product.price,
      });
      console.log(`Seed sukses: ${product.name} (${product.price}) -> ${docRef.id}`);
    }),
  );

  console.log(`Berhasil menambahkan ${missingProducts.length} produk baru ke koleksi 'products'.`);
}

seedProducts().catch((error) => {
  console.error("Gagal seed produk:", error);
  process.exit(1);
});

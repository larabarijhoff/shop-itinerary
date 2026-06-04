import { Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ProductList } from "@/components/product-list";
import { AddProductButton } from "@/components/add-product-button";
import {
  getAllProducts,
  getAllCategories,
  getAllStores,
} from "@/db/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [products, categories, stores] = await Promise.all([
    getAllProducts(),
    getAllCategories(),
    getAllStores(),
  ]);

  return (
    <main className="min-h-screen w-full max-w-5xl mx-auto px-4 py-6 pb-24">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Shop itinerary</h1>
        <p className="text-sm text-muted-foreground">
          Davis 10–15 jun · SF 15–25 jun
        </p>
      </header>

      <Suspense>
        <ProductList
          products={products}
          categories={categories}
          stores={stores}
        />
      </Suspense>

      <AddProductButton categories={categories} stores={stores} />
      <Toaster position="top-center" />
    </main>
  );
}

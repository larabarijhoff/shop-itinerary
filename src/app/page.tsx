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
    <main className="relative min-h-screen w-full max-w-5xl mx-auto px-4 py-6 pb-24">
      {/* Soft pink glow behind the header — subtle "signature" detail */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 right-0 -z-10 h-72 w-72 rounded-full opacity-30 blur-3xl bg-[radial-gradient(circle_at_center,oklch(0.80_0.18_10)_0%,transparent_70%)]"
      />
      <header className="mb-8 relative animate-in fade-in-0 slide-in-from-top-2 duration-500">
        <h1 className="font-heading text-5xl font-medium tracking-tight">
          Shop itinerary
        </h1>
        <p className="font-heading italic text-base text-muted-foreground mt-1.5">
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

      <AddProductButton
        categories={categories}
        stores={stores}
        existingProducts={products}
      />
      <Toaster position="top-center" />
    </main>
  );
}

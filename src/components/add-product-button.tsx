"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ProductSheet } from "@/components/product-sheet";
import type { ProductWithRelations } from "@/components/product-card";

interface Category {
  id: number;
  name: string;
  emoji: string | null;
}
interface Store {
  id: number;
  name: string;
}

export function AddProductButton({
  categories,
  stores,
  existingProducts,
}: {
  categories: Category[];
  stores: Store[];
  existingProducts?: ProductWithRelations[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Agregar producto"
        className="fixed bottom-5 right-5 h-14 w-14 rounded-full z-50 grid place-items-center text-primary-foreground transition-transform hover:scale-105 active:scale-95 shadow-[0_8px_28px_-6px_oklch(0.80_0.18_10/0.55)] bg-[linear-gradient(135deg,oklch(0.82_0.13_25),oklch(0.74_0.16_350))]"
      >
        <Plus className="h-6 w-6" strokeWidth={2.5} />
      </button>
      <ProductSheet
        categories={categories}
        stores={stores}
        existingProducts={existingProducts}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

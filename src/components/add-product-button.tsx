"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductSheet } from "@/components/product-sheet";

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
}: {
  categories: Category[];
  stores: Store[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="lg"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 h-14 w-14 rounded-full shadow-lg z-50 p-0"
        aria-label="Agregar producto"
      >
        <Plus className="h-6 w-6" />
      </Button>
      <ProductSheet
        categories={categories}
        stores={stores}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

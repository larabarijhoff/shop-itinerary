"use client";

import { useState, useTransition } from "react";
import { Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ScreenshotUploader,
  type ExtractionResult,
} from "@/components/screenshot-uploader";
import { createProduct } from "@/app/actions";

interface Category {
  id: number;
  name: string;
  emoji: string | null;
}
interface Store {
  id: number;
  name: string;
}

interface Props {
  categories: Category[];
  stores: Store[];
}

const initialForm = {
  name: "",
  priceUsd: "",
  productUrl: "",
  notes: "",
  categoryId: "",
  storeId: "",
  orderByDate: "",
  priority: "normal" as "urgent" | "normal" | "low",
  destination: "either" as "davis" | "sf" | "either",
  forWhom: "",
  screenshotUrl: "" as string | null | "",
};

export function AddProductSheet({ categories, stores }: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [isPending, startTransition] = useTransition();

  function reset() {
    setForm(initialForm);
  }

  function onExtracted(result: ExtractionResult) {
    const fullName =
      [result.extracted.brand, result.extracted.name]
        .filter(Boolean)
        .join(" ")
        .trim() || form.name;
    setForm((prev) => ({
      ...prev,
      screenshotUrl: result.screenshotUrl,
      name: prev.name || fullName,
      priceUsd:
        prev.priceUsd || (result.extracted.priceUsd?.toString() ?? ""),
      productUrl: prev.productUrl || (result.extracted.productUrl ?? ""),
      notes: prev.notes || (result.extracted.notes ?? ""),
      categoryId:
        prev.categoryId || (result.matchedCategoryId?.toString() ?? ""),
      storeId: prev.storeId || (result.matchedStoreId?.toString() ?? ""),
    }));
    toast.success("Datos extraídos", {
      description: "Revisá los campos antes de guardar",
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Falta el nombre");
      return;
    }
    startTransition(async () => {
      try {
        await createProduct({
          name: form.name.trim(),
          priceUsd: form.priceUsd === "" ? null : form.priceUsd,
          notes: form.notes || null,
          screenshotUrl: form.screenshotUrl || null,
          productUrl: form.productUrl || null,
          categoryId: form.categoryId || null,
          storeId: form.storeId || null,
          orderByDate: form.orderByDate || null,
          priority: form.priority,
          destination: form.destination,
          forWhom: form.forWhom || null,
        });
        toast.success("Agregado a la lista");
        reset();
        setOpen(false);
      } catch (err) {
        console.error(err);
        toast.error("No se pudo guardar", {
          description: err instanceof Error ? err.message : undefined,
        });
      }
    });
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <SheetTrigger
        render={
          <Button
            size="lg"
            className="fixed bottom-4 right-4 h-14 w-14 rounded-full shadow-lg z-50 p-0"
          />
        }
      >
        <Plus className="h-6 w-6" />
        <span className="sr-only">Agregar producto</span>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="h-[92vh] overflow-y-auto p-0 flex flex-col"
      >
        <SheetHeader className="px-4 pt-4">
          <SheetTitle>Nuevo producto</SheetTitle>
        </SheetHeader>
        <form
          onSubmit={onSubmit}
          className="px-4 pb-4 space-y-4 flex-1"
        >
          <ScreenshotUploader
            onExtracted={onExtracted}
            currentScreenshotUrl={form.screenshotUrl || null}
            onClear={() => setForm((f) => ({ ...f, screenshotUrl: "" }))}
          />

          <div className="space-y-1.5">
            <Label htmlFor="name">Nombre</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="ej: Rare Beauty Soft Pinch Blush"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="price">Precio USD</Label>
              <Input
                id="price"
                inputMode="decimal"
                value={form.priceUsd}
                onChange={(e) =>
                  setForm({ ...form, priceUsd: e.target.value })
                }
                placeholder="34.99"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="orderBy">Encargar antes del</Label>
              <Input
                id="orderBy"
                type="date"
                value={form.orderByDate}
                onChange={(e) =>
                  setForm({ ...form, orderByDate: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Categoría</Label>
              <Select
                value={form.categoryId}
                onValueChange={(v) => setForm({ ...form, categoryId: v ?? "" })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="elegir" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id.toString()}>
                      {c.emoji} {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tienda</Label>
              <Select
                value={form.storeId}
                onValueChange={(v) => setForm({ ...form, storeId: v ?? "" })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="elegir" />
                </SelectTrigger>
                <SelectContent>
                  {stores.map((s) => (
                    <SelectItem key={s.id} value={s.id.toString()}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Destino</Label>
              <Select
                value={form.destination}
                onValueChange={(v) => {
                  if (!v) return;
                  setForm({
                    ...form,
                    destination: v as typeof form.destination,
                  });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="davis">Davis</SelectItem>
                  <SelectItem value="sf">San Francisco</SelectItem>
                  <SelectItem value="either">cualquiera</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Prioridad</Label>
              <Select
                value={form.priority}
                onValueChange={(v) => {
                  if (!v) return;
                  setForm({ ...form, priority: v as typeof form.priority });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="urgent">urgente</SelectItem>
                  <SelectItem value="normal">normal</SelectItem>
                  <SelectItem value="low">si llega</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="forWhom">Para quién</Label>
            <Input
              id="forWhom"
              value={form.forWhom}
              onChange={(e) => setForm({ ...form, forWhom: e.target.value })}
              placeholder="mí / mamá / regalo de cumple"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="url">Link al producto</Label>
            <Input
              id="url"
              type="url"
              value={form.productUrl}
              onChange={(e) =>
                setForm({ ...form, productUrl: e.target.value })
              }
              placeholder="https://..."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notas</Label>
            <Textarea
              id="notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="color, talle, variante..."
              rows={2}
            />
          </div>
        </form>
        <SheetFooter className="px-4 pb-4 pt-2 border-t bg-background">
          <Button
            type="button"
            onClick={onSubmit}
            disabled={isPending}
            className="w-full"
          >
            {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Guardar
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

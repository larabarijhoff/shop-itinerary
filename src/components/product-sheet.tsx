"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Separator } from "@/components/ui/separator";
import {
  ScreenshotUploader,
  type ExtractionResult,
} from "@/components/screenshot-uploader";
import { Sparkles, X as XIcon } from "lucide-react";
import { createProduct, updateProduct, joinExistingOrder } from "@/app/actions";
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

type ItemField = {
  id?: number; // set only for items already saved in the DB
  name: string;
  priceUsd: string;
  categoryId: string;
  notes: string;
};

type FormState = {
  parentName: string;
  storeName: string;
  productUrl: string;
  orderByDate: string;
  shippingEta: string;
  destination: "davis" | "sf" | "either";
  priority: "urgent" | "normal" | "low";
  forWhom: string;
  screenshotUrl: string;
  items: ItemField[];
  separateItems: boolean;
};

const emptyItem: ItemField = {
  name: "",
  priceUsd: "",
  categoryId: "",
  notes: "",
};

const emptyForm: FormState = {
  parentName: "",
  storeName: "",
  productUrl: "",
  orderByDate: "",
  shippingEta: "",
  destination: "either",
  priority: "normal",
  forWhom: "",
  screenshotUrl: "",
  items: [{ ...emptyItem }],
  separateItems: false,
};

function formFromProduct(product: ProductWithRelations): FormState {
  const isOrder = product.children && product.children.length > 0;
  const items: ItemField[] = isOrder
    ? product.children!.map((c) => ({
        id: c.id,
        name: c.name,
        priceUsd: c.priceUsd ?? "",
        categoryId: c.category?.id.toString() ?? "",
        notes: c.notes ?? "",
      }))
    : [
        {
          id: product.id,
          name: product.name,
          priceUsd: product.priceUsd ?? "",
          categoryId: product.category?.id.toString() ?? "",
          notes: product.notes ?? "",
        },
      ];
  return {
    parentName: isOrder ? product.name : "",
    storeName: product.store?.name ?? "",
    productUrl: product.productUrl ?? "",
    orderByDate: product.orderByDate ?? "",
    shippingEta: product.shippingEta ?? "",
    destination: product.destination,
    priority: product.priority,
    forWhom: product.forWhom ?? "",
    screenshotUrl: product.screenshotUrl ?? "",
    items,
    separateItems: false,
  };
}

function sumPrices(items: ItemField[]): number {
  return items.reduce((acc, it) => {
    const n = Number(it.priceUsd);
    return Number.isFinite(n) ? acc + n : acc;
  }, 0);
}

interface Props {
  categories: Category[];
  stores: Store[];
  product?: ProductWithRelations | null;
  existingProducts?: ProductWithRelations[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Find an open standalone or order with matching store + destination that the
 * new item could be joined to. Returns first match (most recent).
 */
function findJoinCandidate(
  storeName: string,
  destination: "davis" | "sf" | "either",
  existingProducts: ProductWithRelations[] | undefined
): ProductWithRelations | null {
  if (!existingProducts || !storeName.trim()) return null;
  const wanted = storeName.trim().toLowerCase();
  return (
    existingProducts.find((p) => {
      if (p.store?.name?.toLowerCase() !== wanted) return false;
      // destination compatibility: exact match, or one of them is "either"
      const destOk =
        p.destination === destination ||
        p.destination === "either" ||
        destination === "either";
      if (!destOk) return false;
      // Has at least one unpurchased thing
      const hasOpen =
        (p.children && p.children.length > 0
          ? p.children.some((c) => !c.purchased)
          : !p.purchased);
      return hasOpen;
    }) ?? null
  );
}

export function ProductSheet({
  categories,
  stores,
  product,
  existingProducts,
  open,
  onOpenChange,
}: Props) {
  const isEdit = !!product;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] p-0 gap-0 flex flex-col overflow-hidden">
        <div className="px-5 pt-5 pb-3 border-b shrink-0">
          <DialogTitle>{isEdit ? "Editar" : "Nuevo"}</DialogTitle>
        </div>
        <ProductFormBody
          key={product?.id ?? "new"}
          categories={categories}
          stores={stores}
          product={product ?? null}
          existingProducts={existingProducts}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function ProductFormBody({
  categories,
  stores,
  product,
  existingProducts,
  onDone,
}: {
  categories: Category[];
  stores: Store[];
  product: ProductWithRelations | null;
  existingProducts?: ProductWithRelations[];
  onDone: () => void;
}) {
  const isEdit = !!product;
  const [form, setForm] = useState<FormState>(
    product ? formFromProduct(product) : emptyForm
  );
  const [isPending, startTransition] = useTransition();
  // When user accepts the join suggestion, we remember the target id
  // and the form switches into "joining" mode.
  const [joinTargetId, setJoinTargetId] = useState<number | null>(null);

  const hasMultipleItems = form.items.length > 1;
  // Show parent/total UI only when multi + grouped as order
  const isOrder = hasMultipleItems && !form.separateItems;
  const total = sumPrices(form.items);

  // Suggestion: detect open order/standalone matching the store + destination
  // (only in create mode and when not already joining).
  const joinCandidate = !isEdit && joinTargetId === null
    ? findJoinCandidate(form.storeName, form.destination, existingProducts)
    : null;
  const joiningTarget =
    joinTargetId !== null && existingProducts
      ? existingProducts.find((p) => p.id === joinTargetId) ?? null
      : null;

  function candidateSummary(p: ProductWithRelations): string {
    const hasChildren = p.children && p.children.length > 0;
    if (hasChildren) {
      const openCount = p.children!.filter((c) => !c.purchased).length;
      return `${p.name} · ${p.children!.length} items${
        openCount < p.children!.length ? ` (${openCount} sin comprar)` : ""
      }`;
    }
    const price = p.priceUsd ? ` · $${Number(p.priceUsd).toFixed(2)}` : "";
    return `${p.name}${price}`;
  }

  function updateItem(idx: number, patch: Partial<ItemField>) {
    setForm((f) => ({
      ...f,
      items: f.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  }

  function addItem() {
    setForm((f) => ({ ...f, items: [...f.items, { ...emptyItem }] }));
  }

  function removeItem(idx: number) {
    setForm((f) => {
      const next = f.items.filter((_, i) => i !== idx);
      return { ...f, items: next.length ? next : [{ ...emptyItem }] };
    });
  }

  function onExtracted(result: ExtractionResult) {
    const aiItems = result.itemsWithMatches.map((it) => ({
      name: [it.brand, it.name].filter(Boolean).join(" ").trim() || "",
      priceUsd: it.priceUsd?.toString() ?? "",
      categoryId: it.matchedCategoryId?.toString() ?? "",
      notes: it.notes ?? "",
    }));
    const matchedStoreName = result.matchedStoreId
      ? stores.find((s) => s.id === result.matchedStoreId)?.name ?? ""
      : "";
    const kind = result.extracted.kind;
    const multi = kind !== "single" && aiItems.length > 1;

    setForm((prev) => {
      // Replace items array when multi; merge into existing first item when single.
      let nextItems: ItemField[];
      if (multi) {
        nextItems = aiItems;
      } else {
        const prev0 = prev.items[0] ?? { ...emptyItem };
        const ai0 = aiItems[0] ?? { ...emptyItem };
        nextItems = [
          {
            id: prev0.id,
            name: prev0.name || ai0.name,
            priceUsd: prev0.priceUsd || ai0.priceUsd,
            categoryId: prev0.categoryId || ai0.categoryId,
            notes: prev0.notes || ai0.notes,
          },
        ];
      }

      return {
        ...prev,
        // Always replace screenshot (user just uploaded a new one).
        screenshotUrl: result.screenshotUrl,
        // Fill shared fields only where empty.
        storeName:
          prev.storeName ||
          matchedStoreName ||
          (result.extracted.suggestedStore ?? ""),
        productUrl: prev.productUrl || (result.extracted.productUrl ?? ""),
        shippingEta: prev.shippingEta || (result.extracted.shippingEta ?? ""),
        items: nextItems,
        // Auto-set the toggle based on what AI detected. User can override.
        separateItems: kind === "list" ? true : prev.separateItems,
      };
    });
    toast.success("Datos extraídos", {
      description: multi
        ? `${aiItems.length} items detectados (${
            kind === "list" ? "lista" : "pedido"
          })`
        : "Revisá los campos antes de guardar",
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validItems = form.items.filter((it) => it.name.trim());
    if (validItems.length === 0) {
      toast.error("Falta al menos un nombre");
      return;
    }
    startTransition(async () => {
      try {
        const items = validItems.map((it) => ({
          id: it.id,
          name: it.name.trim(),
          priceUsd: it.priceUsd === "" ? null : it.priceUsd,
          notes: it.notes || null,
          categoryId: it.categoryId || null,
        }));

        // Joining an existing order: shared fields come from the target.
        if (joinTargetId !== null) {
          await joinExistingOrder({ targetId: joinTargetId, items });
          toast.success(
            `Sumado al pedido${
              joiningTarget ? ` de ${joiningTarget.store?.name ?? "tu lista"}` : ""
            }`
          );
          onDone();
          return;
        }

        const payload = {
          parentName: form.parentName.trim() || null,
          storeName: form.storeName.trim() || null,
          screenshotUrl: form.screenshotUrl || null,
          productUrl: form.productUrl || null,
          orderByDate: form.orderByDate || null,
          shippingEta: form.shippingEta || null,
          destination: form.destination,
          priority: form.priority,
          forWhom: form.forWhom || null,
          separate: form.separateItems,
          items,
        };
        if (isEdit && product) {
          await updateProduct({ id: product.id, ...payload });
          const wasOrder = (product.children?.length ?? 0) > 0;
          const splitting = wasOrder && form.separateItems;
          toast.success(
            splitting
              ? "Separado en items sueltos"
              : "Guardado"
          );
        } else {
          await createProduct(payload);
          toast.success("Agregado a la lista");
        }
        onDone();
      } catch (err) {
        console.error(err);
        toast.error("No se pudo guardar", {
          description: err instanceof Error ? err.message : undefined,
        });
      }
    });
  }

  return (
    <>
      <form
        onSubmit={onSubmit}
        className="px-5 py-4 space-y-5 flex-1 min-h-0 overflow-y-auto"
      >
        <ScreenshotUploader
          onExtracted={onExtracted}
          currentScreenshotUrl={form.screenshotUrl || null}
          onClear={() => setForm((f) => ({ ...f, screenshotUrl: "" }))}
        />

        {/* Suggestion: matching open order/standalone for this store + destination */}
        {joinCandidate && joinTargetId === null && (
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2 animate-in fade-in-0 slide-in-from-top-1 duration-300">
            <div className="flex items-start gap-2 text-sm">
              <Sparkles className="h-4 w-4 mt-0.5 text-primary shrink-0" />
              <div className="flex-1">
                <div className="font-medium">
                  Tenés un pedido de {joinCandidate.store?.name ?? "esta tienda"} abierto
                </div>
                <div className="text-muted-foreground text-[13px] mt-0.5">
                  {candidateSummary(joinCandidate)}
                </div>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                onClick={() => setJoinTargetId(joinCandidate.id)}
                className="flex-1"
              >
                Sí, sumar a este pedido
              </Button>
            </div>
          </div>
        )}

        {/* Joining mode: pinned banner showing target */}
        {joinTargetId !== null && joiningTarget && (
          <div className="rounded-xl border border-primary/40 bg-primary/10 p-3 flex items-center gap-2 animate-in fade-in-0 duration-200">
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <div className="flex-1 text-sm">
              <div className="font-medium">
                Sumando a {joiningTarget.store?.name ?? "tu pedido"}
              </div>
              <div className="text-muted-foreground text-[13px]">
                {candidateSummary(joiningTarget)}
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setJoinTargetId(null)}
              aria-label="Cancelar"
              className="h-7 w-7 shrink-0"
            >
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
        )}

        {hasMultipleItems && joinTargetId === null && (
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              ¿Estos items van juntos en un pedido o son cosas sueltas?
            </Label>
            <div className="inline-flex rounded-md border p-0.5 w-full">
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, separateItems: false }))
                }
                className={`flex-1 px-3 py-1.5 text-xs rounded-sm transition-colors ${
                  !form.separateItems
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                📦 pedido (mismo seller)
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, separateItems: true }))
                }
                className={`flex-1 px-3 py-1.5 text-xs rounded-sm transition-colors ${
                  form.separateItems
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                📝 items sueltos
              </button>
            </div>
          </div>
        )}

        {isOrder && joinTargetId === null && (
          <div className="space-y-1.5">
            <Label htmlFor="parentName">Nombre del pedido</Label>
            <Input
              id="parentName"
              value={form.parentName}
              onChange={(e) =>
                setForm({ ...form, parentName: e.target.value })
              }
              placeholder={`ej: CAKES x${form.items.length}`}
            />
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">
              {hasMultipleItems
                ? form.separateItems
                  ? `Items sueltos (${form.items.length})`
                  : `Items (${form.items.length})`
                : "Producto"}
            </Label>
            {isOrder && (
              <div className="text-sm font-mono text-muted-foreground">
                total ${total.toFixed(2)}
              </div>
            )}
          </div>
          <div className="space-y-3">
            {form.items.map((item, idx) => (
              <ItemRow
                key={idx}
                index={idx}
                compact={hasMultipleItems}
                item={item}
                categories={categories}
                onChange={(patch) => updateItem(idx, patch)}
                onRemove={() => removeItem(idx)}
                canRemove={form.items.length > 1}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItem}
            className="w-full"
          >
            <Plus className="h-3 w-3 mr-1" />
            agregar item
          </Button>
        </div>

        {joinTargetId === null && <Separator />}

        {joinTargetId === null && (
        <div className="space-y-4">
          <div className="text-sm font-medium text-muted-foreground">
            {isOrder
              ? "Datos del pedido"
              : form.separateItems
              ? "Defaults para cada item"
              : "Detalles del envío / compra"}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="store">Tienda</Label>
            <Input
              id="store"
              list="stores-datalist"
              value={form.storeName}
              onChange={(e) =>
                setForm({ ...form, storeName: e.target.value })
              }
              placeholder="Sephora, Amazon, o algo nuevo…"
              autoComplete="off"
            />
            <datalist id="stores-datalist">
              {stores.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
            <div className="space-y-1.5">
              <Label htmlFor="shipEta">Demora del envío</Label>
              <Input
                id="shipEta"
                value={form.shippingEta}
                onChange={(e) =>
                  setForm({ ...form, shippingEta: e.target.value })
                }
                placeholder="ej: 3–5 business days"
              />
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
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(v: string) =>
                      v === "davis"
                        ? "Davis"
                        : v === "sf"
                        ? "San Francisco"
                        : "cualquiera"
                    }
                  </SelectValue>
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
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(v: string) =>
                      v === "urgent"
                        ? "urgente"
                        : v === "low"
                        ? "si llega"
                        : "normal"
                    }
                  </SelectValue>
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
            <Label htmlFor="url">Link</Label>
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
        </div>
        )}
      </form>
      <div className="px-5 py-3 border-t bg-background shrink-0">
        <Button
          type="button"
          onClick={onSubmit}
          disabled={isPending}
          className="w-full"
        >
          {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {joinTargetId !== null
            ? "Sumar al pedido"
            : isEdit
            ? "Guardar cambios"
            : "Guardar"}
        </Button>
      </div>
    </>
  );
}

function ItemRow({
  index,
  compact,
  item,
  categories,
  onChange,
  onRemove,
  canRemove,
}: {
  index: number;
  compact: boolean;
  item: ItemField;
  categories: Category[];
  onChange: (patch: Partial<ItemField>) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  return (
    <div
      className={
        compact
          ? "rounded-md border bg-card/50 p-3 space-y-2"
          : "space-y-3"
      }
    >
      <div className="flex items-end gap-2">
        <div className="space-y-1.5 flex-1">
          <Label htmlFor={`name-${index}`} className={compact ? "text-xs" : ""}>
            {compact ? `Item ${index + 1}` : "Nombre"}
          </Label>
          <Input
            id={`name-${index}`}
            value={item.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="ej: Rare Beauty Soft Pinch Blush"
            required
          />
        </div>
        {compact && canRemove && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRemove}
            className="h-9 w-9 text-muted-foreground hover:text-destructive"
            aria-label="Eliminar item"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <Label
            htmlFor={`price-${index}`}
            className={compact ? "text-xs" : ""}
          >
            Precio USD
          </Label>
          <Input
            id={`price-${index}`}
            inputMode="decimal"
            value={item.priceUsd}
            onChange={(e) => onChange({ priceUsd: e.target.value })}
            placeholder="34.99"
          />
        </div>
        <div className="space-y-1.5">
          <Label className={compact ? "text-xs" : ""}>Categoría</Label>
          <Select
            value={item.categoryId}
            onValueChange={(v) => onChange({ categoryId: v ?? "" })}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="elegir">
                {(value: string) => {
                  const c = categories.find(
                    (c) => c.id.toString() === value
                  );
                  return c ? `${c.emoji ?? ""} ${c.name}` : "elegir";
                }}
              </SelectValue>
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
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor={`notes-${index}`}
          className={compact ? "text-xs" : ""}
        >
          Notas
        </Label>
        <Textarea
          id={`notes-${index}`}
          value={item.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder="color, talle, variante..."
          rows={compact ? 1 : 2}
        />
      </div>
    </div>
  );
}

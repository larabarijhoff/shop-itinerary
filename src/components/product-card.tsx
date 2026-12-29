"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { format, parseISO, differenceInCalendarDays } from "date-fns";
import { es } from "date-fns/locale";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  MoreVertical,
  Pencil,
  Trash2,
  Truck,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { togglePurchased, deleteProduct } from "@/app/actions";
import { ProductSheet } from "@/components/product-sheet";
import { cn } from "@/lib/utils";

export interface ProductChild {
  id: number;
  name: string;
  priceUsd: string | null;
  notes: string | null;
  purchased: boolean;
  category: { id: number; name: string; emoji: string | null } | null;
}

export interface ProductWithRelations {
  id: number;
  name: string;
  priceUsd: string | null;
  notes: string | null;
  screenshotUrl: string | null;
  productUrl: string | null;
  orderByDate: string | null;
  shippingEta: string | null;
  priority: "urgent" | "normal" | "low";
  destination: "davis" | "sf" | "either";
  forWhom: string | null;
  purchased: boolean;
  category: { id: number; name: string; emoji: string | null } | null;
  store: { id: number; name: string } | null;
  children?: ProductChild[];
}

interface Category {
  id: number;
  name: string;
  emoji: string | null;
}
interface Store {
  id: number;
  name: string;
}

type Layout = "cards" | "list";

const destinationLabel: Record<ProductWithRelations["destination"], string> = {
  davis: "Davis",
  sf: "SF",
  either: "cualquiera",
};

export function ProductCard({
  product,
  categories,
  stores,
  layout = "cards",
}: {
  product: ProductWithRelations;
  categories: Category[];
  stores: Store[];
  layout?: Layout;
}) {
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const children = product.children ?? [];
  const isOrder = children.length > 0;
  const totalUsd = isOrder
    ? children.reduce((acc, c) => acc + Number(c.priceUsd || 0), 0)
    : Number(product.priceUsd || 0);
  const childrenBought = children.filter((c) => c.purchased).length;
  const allChildrenBought = isOrder && childrenBought === children.length;

  const orderDate = product.orderByDate ? parseISO(product.orderByDate) : null;
  const daysUntilOrder = orderDate
    ? differenceInCalendarDays(orderDate, new Date())
    : null;
  const orderUrgent = daysUntilOrder !== null && daysUntilOrder <= 3;

  const muted = isOrder ? allChildrenBought : product.purchased;

  const dropdown = (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className={
              layout === "list"
                ? "h-7 w-7 shrink-0"
                : "h-7 w-7 -mr-2 -mt-1"
            }
            onClick={(e) => e.stopPropagation()}
          />
        }
      >
        <MoreVertical className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setEditing(true)}>
          <Pencil className="h-4 w-4 mr-2" />
          Editar
        </DropdownMenuItem>
        {product.productUrl && (
          <DropdownMenuItem
            render={
              <a
                href={product.productUrl}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Abrir link
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            const msg = isOrder
              ? `¿Eliminar este pedido y sus ${children.length} items?`
              : "¿Eliminar este producto?";
            if (confirm(msg)) {
              startTransition(() => deleteProduct(product.id));
            }
          }}
        >
          <Trash2 className="h-4 w-4 mr-2" />
          Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const sheet = (
    <ProductSheet
      categories={categories}
      stores={stores}
      product={editing ? product : null}
      open={editing}
      onOpenChange={setEditing}
    />
  );

  if (layout === "list") {
    return (
      <li
        className={cn(
          "px-4 py-3 transition-all duration-200 hover:bg-primary/5",
          muted && "opacity-50",
          isOrder && "cursor-pointer"
        )}
        onClick={(e) => {
          if (isOrder) {
            // Only toggle expand when clicking the row itself, not children
            if ((e.target as HTMLElement).closest("[data-no-row-click]"))
              return;
            setExpanded((v) => !v);
          }
        }}
      >
        <div className="flex items-center gap-2">
          {isOrder ? (
            <div className="shrink-0 w-5 flex justify-center text-muted-foreground">
              {expanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </div>
          ) : (
            <div data-no-row-click className="shrink-0">
              <Checkbox
                id={`bought-${product.id}`}
                checked={product.purchased}
                disabled={isPending}
                onCheckedChange={(checked) =>
                  startTransition(() =>
                    togglePurchased(product.id, !!checked)
                  )
                }
              />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div
              className={cn(
                "text-base font-medium leading-snug truncate",
                muted && "line-through"
              )}
            >
              {isOrder && (
                <span className="mr-1 text-muted-foreground">📦</span>
              )}
              {product.name}
              {isOrder && (
                <span className="text-sm text-muted-foreground font-normal ml-1.5">
                  ({childrenBought}/{children.length})
                </span>
              )}
            </div>
            <div className="text-[13px] text-muted-foreground flex flex-wrap gap-x-2 leading-snug mt-0.5">
              {product.store && <span>{product.store.name}</span>}
              <span>→ {destinationLabel[product.destination]}</span>
              {!isOrder && product.category && (
                <span>
                  {product.category.emoji} {product.category.name}
                </span>
              )}
              {product.shippingEta && (
                <span className="inline-flex items-center gap-0.5">
                  <Truck className="h-3 w-3" />
                  {product.shippingEta}
                </span>
              )}
              {product.priority === "urgent" && (
                <span className="text-destructive font-medium">URGENTE</span>
              )}
              {orderDate && !muted && (
                <span
                  className={
                    orderUrgent ? "text-destructive font-medium" : ""
                  }
                >
                  ← {format(orderDate, "d MMM", { locale: es })}
                  {daysUntilOrder !== null && daysUntilOrder >= 0 && (
                    <>
                      {" "}
                      ({daysUntilOrder === 0 ? "hoy" : `${daysUntilOrder}d`})
                    </>
                  )}
                  {daysUntilOrder !== null && daysUntilOrder < 0 &&
                    " (vencido)"}
                </span>
              )}
            </div>
          </div>
          {(isOrder || product.priceUsd) && (
            <div className="font-mono text-base shrink-0 tabular-nums">
              ${totalUsd.toFixed(2)}
            </div>
          )}
          <div data-no-row-click>{dropdown}</div>
        </div>

        {isOrder && expanded && (
          <ul
            data-no-row-click
            className="mt-2 ml-7 space-y-1.5 border-l border-border pl-3"
          >
            {children.map((child) => (
              <li
                key={child.id}
                className="flex items-start gap-2 text-[13px]"
              >
                <Checkbox
                  id={`bought-${child.id}`}
                  checked={child.purchased}
                  onCheckedChange={(checked) =>
                    startTransition(() =>
                      togglePurchased(child.id, !!checked)
                    )
                  }
                  className="mt-0.5"
                />
                <label
                  htmlFor={`bought-${child.id}`}
                  className={cn(
                    "flex-1 cursor-pointer select-none flex items-baseline justify-between gap-2",
                    child.purchased && "line-through opacity-60"
                  )}
                >
                  <span className="flex-1 min-w-0">
                    <span className="font-medium">{child.name}</span>
                    {child.category && (
                      <span className="text-muted-foreground ml-1.5">
                        · {child.category.emoji} {child.category.name}
                      </span>
                    )}
                  </span>
                  {child.priceUsd && (
                    <span className="font-mono tabular-nums shrink-0">
                      ${Number(child.priceUsd).toFixed(2)}
                    </span>
                  )}
                </label>
              </li>
            ))}
          </ul>
        )}
        {sheet}
      </li>
    );
  }

  // ---- Cards layout (default) -------------------------------------------
  return (
    <Card
      className={cn(
        "overflow-hidden flex flex-col transition-all duration-200 hover:shadow-[0_8px_24px_-12px_oklch(0.80_0.15_10/0.35)] hover:border-primary/20",
        muted && "opacity-50"
      )}
    >
      {product.screenshotUrl && (
        <div className="relative aspect-[4/3] bg-muted">
          <Image
            src={product.screenshotUrl}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover"
          />
          {isOrder && (
            <Badge
              variant="secondary"
              className="absolute top-2 left-2 text-[10px]"
            >
              📦 {children.length} items
            </Badge>
          )}
        </div>
      )}
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={cn(
              "font-medium leading-snug text-base",
              muted && "line-through"
            )}
          >
            {product.name}
          </h3>
          {dropdown}
        </div>

        {(isOrder || product.priceUsd) && (
          <div className="font-mono text-lg font-semibold tabular-nums">
            ${totalUsd.toFixed(2)}
            {isOrder && (
              <span className="text-xs text-muted-foreground ml-1.5 font-sans font-normal">
                total
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-1">
          {!isOrder && product.category && (
            <Badge variant="secondary" className="text-[11px]">
              {product.category.emoji} {product.category.name}
            </Badge>
          )}
          {product.store && (
            <Badge variant="outline" className="text-[11px]">
              {product.store.name}
            </Badge>
          )}
          <Badge variant="outline" className="text-[11px]">
            → {destinationLabel[product.destination]}
          </Badge>
          {product.priority === "urgent" && (
            <Badge variant="destructive" className="text-[11px]">
              URGENTE
            </Badge>
          )}
          {product.shippingEta && (
            <Badge variant="outline" className="text-[11px]">
              <Truck className="h-3 w-3 mr-1" />
              {product.shippingEta}
            </Badge>
          )}
        </div>

        {(product.forWhom || (!isOrder && product.notes)) && (
          <div className="text-[13px] text-muted-foreground space-y-0.5">
            {product.forWhom && <div>para: {product.forWhom}</div>}
            {!isOrder && product.notes && (
              <div className="italic">{product.notes}</div>
            )}
          </div>
        )}

        {orderDate && !muted && (
          <div
            className={cn(
              "text-[13px]",
              orderUrgent
                ? "text-destructive font-medium"
                : "text-muted-foreground"
            )}
          >
            encargar antes del {format(orderDate, "d 'de' MMM", { locale: es })}
            {daysUntilOrder !== null && daysUntilOrder >= 0 && (
              <> · {daysUntilOrder === 0 ? "hoy" : `en ${daysUntilOrder}d`}</>
            )}
            {daysUntilOrder !== null && daysUntilOrder < 0 && <> · vencido</>}
          </div>
        )}

        {isOrder ? (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setExpanded((e) => !e)}
              className="justify-between h-8 -mx-1 px-2 text-xs"
            >
              <span>
                items ({childrenBought}/{children.length} comprados)
              </span>
              {expanded ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </Button>
            {expanded && (
              <ul className="space-y-2 mt-1">
                {children.map((child) => (
                  <li
                    key={child.id}
                    className="flex items-start gap-2 text-xs border-l-2 border-border pl-2"
                  >
                    <Checkbox
                      id={`bought-${child.id}-card`}
                      checked={child.purchased}
                      onCheckedChange={(checked) =>
                        startTransition(() =>
                          togglePurchased(child.id, !!checked)
                        )
                      }
                      className="mt-0.5"
                    />
                    <label
                      htmlFor={`bought-${child.id}-card`}
                      className={cn(
                        "flex-1 cursor-pointer select-none",
                        child.purchased && "line-through opacity-60"
                      )}
                    >
                      <div className="font-medium">{child.name}</div>
                      <div className="text-muted-foreground flex flex-wrap gap-x-2">
                        {child.priceUsd && (
                          <span className="font-mono">
                            ${Number(child.priceUsd).toFixed(2)}
                          </span>
                        )}
                        {child.category && (
                          <span>
                            {child.category.emoji} {child.category.name}
                          </span>
                        )}
                      </div>
                      {child.notes && (
                        <div className="text-muted-foreground italic">
                          {child.notes}
                        </div>
                      )}
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2 mt-auto pt-1">
            <Checkbox
              id={`bought-${product.id}-card`}
              checked={product.purchased}
              disabled={isPending}
              onCheckedChange={(checked) =>
                startTransition(() => togglePurchased(product.id, !!checked))
              }
            />
            <label
              htmlFor={`bought-${product.id}-card`}
              className="text-xs text-muted-foreground select-none cursor-pointer"
            >
              {product.purchased ? (
                <span className="flex items-center gap-1">
                  <Check className="h-3 w-3" />
                  comprado
                </span>
              ) : (
                "marcar como comprado"
              )}
            </label>
          </div>
        )}
      </div>
      {sheet}
    </Card>
  );
}

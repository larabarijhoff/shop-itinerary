"use client";

import Image from "next/image";
import { useTransition } from "react";
import { format, parseISO, differenceInDays } from "date-fns";
import { Check, ExternalLink, MoreVertical, Trash2 } from "lucide-react";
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
import { cn } from "@/lib/utils";

export interface ProductWithRelations {
  id: number;
  name: string;
  priceUsd: string | null;
  notes: string | null;
  screenshotUrl: string | null;
  productUrl: string | null;
  orderByDate: string | null;
  priority: "urgent" | "normal" | "low";
  destination: "davis" | "sf" | "either";
  forWhom: string | null;
  purchased: boolean;
  category: { id: number; name: string; emoji: string | null } | null;
  store: { id: number; name: string } | null;
}

const destinationLabel: Record<ProductWithRelations["destination"], string> = {
  davis: "Davis",
  sf: "SF",
  either: "cualquiera",
};

export function ProductCard({ product }: { product: ProductWithRelations }) {
  const [isPending, startTransition] = useTransition();

  const orderDate = product.orderByDate ? parseISO(product.orderByDate) : null;
  const daysUntilOrder = orderDate ? differenceInDays(orderDate, new Date()) : null;
  const orderUrgent = daysUntilOrder !== null && daysUntilOrder <= 3;

  return (
    <Card
      className={cn(
        "overflow-hidden flex flex-col transition-opacity",
        product.purchased && "opacity-50"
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
        </div>
      )}
      <div className="p-3 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={cn(
              "font-medium leading-tight text-sm",
              product.purchased && "line-through"
            )}
          >
            {product.name}
          </h3>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 -mr-2 -mt-1"
                />
              }
            >
              <MoreVertical className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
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
                  if (confirm("¿Eliminar este producto?")) {
                    startTransition(() => deleteProduct(product.id));
                  }
                }}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {product.priceUsd && (
          <div className="font-mono text-base font-semibold">
            ${product.priceUsd}
          </div>
        )}

        <div className="flex flex-wrap gap-1">
          {product.category && (
            <Badge variant="secondary" className="text-[10px]">
              {product.category.emoji} {product.category.name}
            </Badge>
          )}
          {product.store && (
            <Badge variant="outline" className="text-[10px]">
              {product.store.name}
            </Badge>
          )}
          <Badge variant="outline" className="text-[10px]">
            → {destinationLabel[product.destination]}
          </Badge>
          {product.priority === "urgent" && (
            <Badge variant="destructive" className="text-[10px]">
              URGENTE
            </Badge>
          )}
        </div>

        {(product.forWhom || product.notes) && (
          <div className="text-xs text-muted-foreground space-y-0.5">
            {product.forWhom && <div>para: {product.forWhom}</div>}
            {product.notes && <div className="italic">{product.notes}</div>}
          </div>
        )}

        {orderDate && !product.purchased && (
          <div
            className={cn(
              "text-xs",
              orderUrgent ? "text-destructive font-medium" : "text-muted-foreground"
            )}
          >
            encargar antes del {format(orderDate, "d 'de' MMM")}
            {daysUntilOrder !== null && daysUntilOrder >= 0 && (
              <> · {daysUntilOrder === 0 ? "hoy" : `en ${daysUntilOrder}d`}</>
            )}
            {daysUntilOrder !== null && daysUntilOrder < 0 && <> · vencido</>}
          </div>
        )}

        <div className="flex items-center gap-2 mt-auto pt-1">
          <Checkbox
            id={`bought-${product.id}`}
            checked={product.purchased}
            disabled={isPending}
            onCheckedChange={(checked) =>
              startTransition(() => togglePurchased(product.id, !!checked))
            }
          />
          <label
            htmlFor={`bought-${product.id}`}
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
      </div>
    </Card>
  );
}

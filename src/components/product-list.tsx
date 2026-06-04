"use client";

import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  ProductCard,
  type ProductWithRelations,
} from "@/components/product-card";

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
  products: ProductWithRelations[];
  categories: Category[];
  stores: Store[];
}

const ORDERS_GROUP = "📦 Pedidos";

export function ProductList({ products, categories, stores }: Props) {
  const [view, setView] = useState<"all" | "category" | "store" | "timeline">(
    "all"
  );

  const grouped = useMemo(() => {
    const byCategory = new Map<string, ProductWithRelations[]>();
    const byStore = new Map<string, ProductWithRelations[]>();
    for (const p of products) {
      const isOrder = (p.children?.length ?? 0) > 0;
      const catKey = isOrder
        ? ORDERS_GROUP
        : p.category
        ? `${p.category.emoji ?? ""} ${p.category.name}`
        : "sin categoría";
      const storeKey = p.store?.name ?? "sin tienda";
      if (!byCategory.has(catKey)) byCategory.set(catKey, []);
      byCategory.get(catKey)!.push(p);
      if (!byStore.has(storeKey)) byStore.set(storeKey, []);
      byStore.get(storeKey)!.push(p);
    }
    // Surface orders group first when present.
    const sortedCats = Array.from(byCategory.entries()).sort(([a], [b]) => {
      if (a === ORDERS_GROUP) return -1;
      if (b === ORDERS_GROUP) return 1;
      return a.localeCompare(b);
    });
    return {
      byCategory: sortedCats,
      byStore: Array.from(byStore.entries()).sort(([a], [b]) =>
        a.localeCompare(b)
      ),
    };
  }, [products]);

  const timelineGroups = useMemo(() => {
    const withDates = products.filter((p) => {
      if (!p.orderByDate) return false;
      const isOrder = (p.children?.length ?? 0) > 0;
      if (isOrder) {
        return p.children!.some((c) => !c.purchased);
      }
      return !p.purchased;
    });
    const map = new Map<string, ProductWithRelations[]>();
    for (const p of withDates) {
      const key = p.orderByDate!;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [products]);

  if (products.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
        Todavía no agregaste nada. Tocá el <strong>+</strong> abajo a la derecha
        para sumar tu primer producto.
      </div>
    );
  }

  return (
    <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="all">Todo</TabsTrigger>
        <TabsTrigger value="category">Categoría</TabsTrigger>
        <TabsTrigger value="store">Tienda</TabsTrigger>
        <TabsTrigger value="timeline">Timeline</TabsTrigger>
      </TabsList>

      <TabsContent value="all" className="mt-4">
        <Grid items={products} categories={categories} stores={stores} />
      </TabsContent>

      <TabsContent value="category" className="mt-4 space-y-6">
        {grouped.byCategory.map(([key, items]) => (
          <Section key={key} title={key} count={items.length}>
            <Grid items={items} categories={categories} stores={stores} />
          </Section>
        ))}
      </TabsContent>

      <TabsContent value="store" className="mt-4 space-y-6">
        {grouped.byStore.map(([key, items]) => (
          <Section key={key} title={key} count={items.length}>
            <Grid items={items} categories={categories} stores={stores} />
          </Section>
        ))}
      </TabsContent>

      <TabsContent value="timeline" className="mt-4 space-y-6">
        {timelineGroups.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center p-8">
            Ningún producto tiene fecha límite de encargo. Agregale fechas a las
            cosas que vas a pedir online para que aparezcan acá.
          </div>
        ) : (
          timelineGroups.map(([dateStr, items]) => (
            <Section
              key={dateStr}
              title={format(parseISO(dateStr), "EEEE d 'de' MMMM", {
                locale: es,
              })}
              count={items.length}
            >
              <Grid items={items} categories={categories} stores={stores} />
            </Section>
          ))
        )}
      </TabsContent>
    </Tabs>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold capitalize">{title}</h2>
        <span className="text-xs text-muted-foreground">({count})</span>
        <Separator className="flex-1" />
      </div>
      {children}
    </section>
  );
}

function Grid({
  items,
  categories,
  stores,
}: {
  items: ProductWithRelations[];
  categories: Category[];
  stores: Store[];
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((p) => (
        <ProductCard
          key={p.id}
          product={p}
          categories={categories}
          stores={stores}
        />
      ))}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { LayoutGrid, List as ListIcon } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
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
const LAYOUT_KEY = "shop-itinerary:layout";

type Layout = "cards" | "list";

export function ProductList({ products, categories, stores }: Props) {
  const [view, setView] = useState<"all" | "category" | "store" | "timeline">(
    "all"
  );
  const [layout, setLayout] = useState<Layout>("cards");

  // Load persisted layout on mount, save on change.
  useEffect(() => {
    const saved = localStorage.getItem(LAYOUT_KEY);
    if (saved === "cards" || saved === "list") setLayout(saved);
  }, []);
  useEffect(() => {
    localStorage.setItem(LAYOUT_KEY, layout);
  }, [layout]);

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
      <div className="relative rounded-2xl border border-border/60 p-12 text-center overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-40 bg-[radial-gradient(circle_at_50%_0%,oklch(0.80_0.18_10/0.25)_0%,transparent_60%)]"
        />
        <div className="text-5xl mb-3">🛍️</div>
        <p className="font-heading text-lg italic mb-1">empezá tu lista</p>
        <p className="text-sm text-muted-foreground">
          Tocá el <strong className="text-primary">+</strong> rosa abajo a la
          derecha y subí el primer screenshot.
        </p>
      </div>
    );
  }

  return (
    <Tabs
      value={view}
      onValueChange={(v) => setView(v as typeof view)}
      className="animate-in fade-in-0 duration-500 delay-100 fill-mode-both"
    >
      <div className="flex items-center gap-2">
        <TabsList className="grid flex-1 grid-cols-4">
          <TabsTrigger value="all">Todo</TabsTrigger>
          <TabsTrigger value="category">Categoría</TabsTrigger>
          <TabsTrigger value="store">Tienda</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>
        <div className="inline-flex rounded-full border bg-card/40 p-0.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setLayout("cards")}
            className={`h-7 w-7 rounded-full transition-colors ${
              layout === "cards"
                ? "bg-primary/15 text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
            aria-label="Vista tarjetas"
            aria-pressed={layout === "cards"}
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setLayout("list")}
            className={`h-7 w-7 rounded-full transition-colors ${
              layout === "list"
                ? "bg-primary/15 text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
            aria-label="Vista lista"
            aria-pressed={layout === "list"}
          >
            <ListIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <TabsContent value="all" className="mt-4">
        <Grid
          items={products}
          categories={categories}
          stores={stores}
          layout={layout}
        />
      </TabsContent>

      <TabsContent value="category" className="mt-4 space-y-6">
        {grouped.byCategory.map(([key, items]) => (
          <Section key={key} title={key} count={items.length}>
            <Grid
              items={items}
              categories={categories}
              stores={stores}
              layout={layout}
            />
          </Section>
        ))}
      </TabsContent>

      <TabsContent value="store" className="mt-4 space-y-6">
        {grouped.byStore.map(([key, items]) => (
          <Section key={key} title={key} count={items.length}>
            <Grid
              items={items}
              categories={categories}
              stores={stores}
              layout={layout}
            />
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
              <Grid
                items={items}
                categories={categories}
                stores={stores}
                layout={layout}
              />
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
      <div className="flex items-baseline gap-2">
        <h2 className="font-heading text-xl font-medium tracking-tight capitalize">
          {title}
        </h2>
        <span className="text-sm text-muted-foreground">({count})</span>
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
  layout,
}: {
  items: ProductWithRelations[];
  categories: Category[];
  stores: Store[];
  layout: Layout;
}) {
  if (layout === "list") {
    return (
      <ul className="divide-y divide-border/60 rounded-2xl border border-border/60 overflow-hidden bg-card/40 backdrop-blur-sm">
        {items.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            categories={categories}
            stores={stores}
            layout="list"
          />
        ))}
      </ul>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((p) => (
        <ProductCard
          key={p.id}
          product={p}
          categories={categories}
          stores={stores}
          layout="cards"
        />
      ))}
    </div>
  );
}

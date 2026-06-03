"use client";

import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { ProductCard, type ProductWithRelations } from "@/components/product-card";

interface Props {
  products: ProductWithRelations[];
}

export function ProductList({ products }: Props) {
  const [view, setView] = useState<"all" | "category" | "store" | "timeline">(
    "all"
  );

  const grouped = useMemo(() => {
    const byCategory = new Map<string, ProductWithRelations[]>();
    const byStore = new Map<string, ProductWithRelations[]>();
    for (const p of products) {
      const catKey = p.category
        ? `${p.category.emoji ?? ""} ${p.category.name}`
        : "sin categoría";
      const storeKey = p.store?.name ?? "sin tienda";
      if (!byCategory.has(catKey)) byCategory.set(catKey, []);
      byCategory.get(catKey)!.push(p);
      if (!byStore.has(storeKey)) byStore.set(storeKey, []);
      byStore.get(storeKey)!.push(p);
    }
    return { byCategory, byStore };
  }, [products]);

  const timelineGroups = useMemo(() => {
    const withDates = products.filter(
      (p) => p.orderByDate && !p.purchased
    );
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
        <Grid items={products} />
      </TabsContent>

      <TabsContent value="category" className="mt-4 space-y-6">
        {Array.from(grouped.byCategory.entries()).map(([key, items]) => (
          <Section key={key} title={key} count={items.length}>
            <Grid items={items} />
          </Section>
        ))}
      </TabsContent>

      <TabsContent value="store" className="mt-4 space-y-6">
        {Array.from(grouped.byStore.entries()).map(([key, items]) => (
          <Section key={key} title={key} count={items.length}>
            <Grid items={items} />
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
              title={format(parseISO(dateStr), "EEEE d 'de' MMMM", { locale: es })}
              count={items.length}
            >
              <Grid items={items} />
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

function Grid({ items }: { items: ProductWithRelations[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

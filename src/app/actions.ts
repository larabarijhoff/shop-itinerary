"use server";

import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { products, categories, stores } from "@/db/schema";
import { extractProductFromScreenshot } from "@/ai/extract-product";

// ----- Shared helpers -----------------------------------------------------

async function resolveStoreId(input: {
  storeId?: number | null;
  storeName?: string | null;
}): Promise<number | null> {
  if (input.storeId) return input.storeId;
  const name = input.storeName?.trim();
  if (!name) return null;
  const db = getDb();
  const existing = await db
    .select()
    .from(stores)
    .where(sql`lower(${stores.name}) = lower(${name})`)
    .limit(1);
  if (existing.length > 0) return existing[0].id;
  const [created] = await db
    .insert(stores)
    .values({ name, isOnline: false })
    .returning();
  return created.id;
}

// ----- Schemas ------------------------------------------------------------

const NullableNumberFromString = z
  .union([z.string(), z.number(), z.null()])
  .transform((v) => (v === null || v === "" ? null : Number(v)))
  .refine((v) => v === null || (!Number.isNaN(v) && v >= 0));

const NullableIdFromString = z
  .union([z.string(), z.number(), z.null()])
  .transform((v) => (v === null || v === "" ? null : Number(v)));

const ItemInputSchema = z.object({
  // Row id when the item already exists; absent for newly added items.
  id: z.number().int().positive().optional(),
  name: z.string().min(1),
  priceUsd: NullableNumberFromString,
  notes: z.string().nullable().optional(),
  categoryId: NullableIdFromString,
  forWhom: z.string().nullable().optional(),
});

const SharedFieldsSchema = z.object({
  storeId: NullableIdFromString.optional(),
  storeName: z.string().nullable().optional(),
  screenshotUrl: z.string().url().nullable().optional(),
  productUrl: z.string().url().nullable().optional().or(z.literal("")),
  orderByDate: z.string().nullable().optional(),
  shippingEta: z.string().nullable().optional(),
  destination: z.enum(["davis", "sf", "either"]).default("either"),
  priority: z.enum(["urgent", "normal", "low"]).default("normal"),
  forWhom: z.string().nullable().optional(),
});

/**
 * If items.length === 1 → single product row (item fields merged with shared)
 * If items.length > 1 && !separate → parent row + N children (an "order")
 * If items.length > 1 && separate → N independent single products, all sharing the same shared fields as defaults
 */
const SaveProductInputSchema = SharedFieldsSchema.extend({
  parentName: z.string().nullable().optional(),
  items: z.array(ItemInputSchema).min(1),
  separate: z.boolean().default(false),
});

const UpdateProductInputSchema = SaveProductInputSchema.extend({
  id: z.number().int().positive(),
});

type SharedFields = z.infer<typeof SharedFieldsSchema>;
type ItemInput = z.infer<typeof ItemInputSchema>;

// ----- Create / Update ----------------------------------------------------

function priceToString(v: number | null) {
  return v?.toString() ?? null;
}

type PurchaseState = { purchased: boolean; purchasedAt: Date | null };

/**
 * Editing an order replaces its rows, so read the purchase state first and
 * carry it over by item id. Only rows of this product are looked up: an unknown
 * id is treated as a new, unpurchased item.
 */
async function getPurchaseStates(productId: number) {
  const rows = await getDb()
    .select({
      id: products.id,
      purchased: products.purchased,
      purchasedAt: products.purchasedAt,
    })
    .from(products)
    .where(or(eq(products.id, productId), eq(products.parentId, productId)));
  const byId = new Map(rows.map((r) => [r.id, r]));

  return (item: ItemInput): PurchaseState => {
    const row = item.id === undefined ? undefined : byId.get(item.id);
    return {
      purchased: row?.purchased ?? false,
      purchasedAt: row?.purchasedAt ?? null,
    };
  };
}

async function insertParentAndChildren({
  shared,
  parentName,
  items,
  resolvedStoreId,
}: {
  shared: SharedFields;
  parentName: string | null;
  items: ItemInput[];
  resolvedStoreId: number | null;
}) {
  const db = getDb();
  const finalParentName =
    parentName?.trim() ||
    (items.length === 1
      ? items[0].name
      : `${items[0].name} +${items.length - 1}`);

  const [parent] = await db
    .insert(products)
    .values({
      name: finalParentName,
      priceUsd: null,
      screenshotUrl: shared.screenshotUrl ?? null,
      productUrl: shared.productUrl || null,
      storeId: resolvedStoreId,
      orderByDate: shared.orderByDate || null,
      shippingEta: shared.shippingEta ?? null,
      destination: shared.destination,
      priority: shared.priority,
      forWhom: shared.forWhom ?? null,
    })
    .returning();

  await db.insert(products).values(
    items.map((it) => ({
      parentId: parent.id,
      name: it.name,
      priceUsd: priceToString(it.priceUsd),
      notes: it.notes ?? null,
      categoryId: it.categoryId,
      forWhom: it.forWhom ?? shared.forWhom ?? null,
      // Children don't carry shared visual fields — they read from parent at render.
      destination: shared.destination,
      priority: shared.priority,
    }))
  );

  return parent;
}

function buildSingleProductRow({
  it,
  shared,
  resolvedStoreId,
}: {
  it: ItemInput;
  shared: SharedFields;
  resolvedStoreId: number | null;
}) {
  return {
    name: it.name,
    priceUsd: priceToString(it.priceUsd),
    notes: it.notes ?? null,
    categoryId: it.categoryId,
    screenshotUrl: shared.screenshotUrl ?? null,
    productUrl: shared.productUrl || null,
    storeId: resolvedStoreId,
    orderByDate: shared.orderByDate || null,
    shippingEta: shared.shippingEta ?? null,
    destination: shared.destination,
    priority: shared.priority,
    forWhom: it.forWhom ?? shared.forWhom ?? null,
  };
}

export async function createProduct(input: unknown) {
  const parsed = SaveProductInputSchema.parse(input);
  const db = getDb();
  const resolvedStoreId = await resolveStoreId({
    storeId: parsed.storeId ?? null,
    storeName: parsed.storeName ?? null,
  });

  // 1 item → single product
  if (parsed.items.length === 1) {
    const [row] = await db
      .insert(products)
      .values(
        buildSingleProductRow({
          it: parsed.items[0],
          shared: parsed,
          resolvedStoreId,
        })
      )
      .returning();
    revalidatePath("/");
    return row;
  }

  // N items + separate → N independent products sharing the same shared fields
  if (parsed.separate) {
    const rows = await db
      .insert(products)
      .values(
        parsed.items.map((it) =>
          buildSingleProductRow({ it, shared: parsed, resolvedStoreId })
        )
      )
      .returning();
    revalidatePath("/");
    return rows;
  }

  // N items + !separate → parent + children order
  const parent = await insertParentAndChildren({
    shared: parsed,
    parentName: parsed.parentName ?? null,
    items: parsed.items,
    resolvedStoreId,
  });
  revalidatePath("/");
  return parent;
}

export async function updateProduct(input: unknown) {
  const parsed = UpdateProductInputSchema.parse(input);
  const db = getDb();

  const existing = await db
    .select({ id: products.id, parentId: products.parentId })
    .from(products)
    .where(eq(products.id, parsed.id))
    .limit(1);
  if (existing.length === 0) {
    throw new Error("Producto no encontrado");
  }
  if (existing[0].parentId !== null) {
    throw new Error(
      "No se puede editar un sub-item directamente; editá la order padre"
    );
  }

  const resolvedStoreId = await resolveStoreId({
    storeId: parsed.storeId ?? null,
    storeName: parsed.storeName ?? null,
  });

  const purchaseStateOf = await getPurchaseStates(parsed.id);

  // Split: existing record (single or order) → N independent standalones,
  // each carrying the shared fields. The current record is deleted (cascade
  // takes children with it) and N fresh rows are inserted.
  if (parsed.items.length > 1 && parsed.separate) {
    const existing = await db.query.products.findFirst({
      where: eq(products.id, parsed.id),
      columns: { screenshotUrl: true },
    });
    await db.delete(products).where(eq(products.id, parsed.id));
    const inheritScreenshot =
      parsed.screenshotUrl ?? existing?.screenshotUrl ?? null;
    await db.insert(products).values(
      parsed.items.map((it, idx) => ({
        name: it.name,
        priceUsd: priceToString(it.priceUsd),
        notes: it.notes ?? null,
        categoryId: it.categoryId,
        // Keep the original screenshot on the first one, blank for the rest —
        // less surprising than duplicating the same image to unrelated items.
        screenshotUrl: idx === 0 ? inheritScreenshot : null,
        productUrl: parsed.productUrl || null,
        storeId: resolvedStoreId,
        orderByDate: parsed.orderByDate || null,
        shippingEta: parsed.shippingEta ?? null,
        destination: parsed.destination,
        priority: parsed.priority,
        forWhom: it.forWhom ?? parsed.forWhom ?? null,
        ...purchaseStateOf(it),
      }))
    );
    revalidatePath("/");
    return null;
  }

  if (parsed.items.length === 1) {
    // Update as single product. If it had children before, delete them.
    const it = parsed.items[0];
    await db
      .delete(products)
      .where(eq(products.parentId, parsed.id));
    const [row] = await db
      .update(products)
      .set({
        name: it.name,
        priceUsd: priceToString(it.priceUsd),
        notes: it.notes ?? null,
        categoryId: it.categoryId,
        screenshotUrl: parsed.screenshotUrl ?? null,
        productUrl: parsed.productUrl || null,
        storeId: resolvedStoreId,
        orderByDate: parsed.orderByDate || null,
        shippingEta: parsed.shippingEta ?? null,
        destination: parsed.destination,
        priority: parsed.priority,
        forWhom: it.forWhom ?? parsed.forWhom ?? null,
        ...purchaseStateOf(it),
        updatedAt: new Date(),
      })
      .where(eq(products.id, parsed.id))
      .returning();
    revalidatePath("/");
    return row;
  }

  // Multi-item: update parent fields, replace children.
  const finalParentName =
    parsed.parentName?.trim() ||
    `${parsed.items[0].name} +${parsed.items.length - 1}`;

  const [parent] = await db
    .update(products)
    .set({
      name: finalParentName,
      priceUsd: null,
      notes: null,
      categoryId: null,
      screenshotUrl: parsed.screenshotUrl ?? null,
      productUrl: parsed.productUrl || null,
      storeId: resolvedStoreId,
      orderByDate: parsed.orderByDate || null,
      shippingEta: parsed.shippingEta ?? null,
      destination: parsed.destination,
      priority: parsed.priority,
      forWhom: parsed.forWhom ?? null,
      updatedAt: new Date(),
    })
    .where(eq(products.id, parsed.id))
    .returning();

  // Replace children (simplest correct approach for MVP).
  await db.delete(products).where(eq(products.parentId, parsed.id));
  await db.insert(products).values(
    parsed.items.map((it) => ({
      parentId: parsed.id,
      name: it.name,
      priceUsd: priceToString(it.priceUsd),
      notes: it.notes ?? null,
      categoryId: it.categoryId,
      forWhom: it.forWhom ?? parsed.forWhom ?? null,
      destination: parsed.destination,
      priority: parsed.priority,
      ...purchaseStateOf(it),
    }))
  );

  revalidatePath("/");
  return parent;
}

// ----- Join existing order ------------------------------------------------

const JoinInputSchema = z.object({
  targetId: z.number().int().positive(),
  items: z.array(ItemInputSchema).min(1),
});

export async function joinExistingOrder(input: unknown) {
  const parsed = JoinInputSchema.parse(input);
  const db = getDb();

  const target = await db.query.products.findFirst({
    where: eq(products.id, parsed.targetId),
    with: { children: true, store: true },
  });
  if (!target) throw new Error("No encontré ese producto/pedido");

  let parentId: number;

  if (target.parentId !== null) {
    // Target itself is a child — join its parent instead
    parentId = target.parentId;
  } else if (target.children && target.children.length > 0) {
    // Target is already a parent (existing order) — just add new children
    parentId = target.id;
  } else {
    // Target is a standalone — convert to a parent + move target into children
    const seedName = target.store?.name
      ? `${target.store.name} x2`
      : `${target.name} +1`;

    const [newParent] = await db
      .insert(products)
      .values({
        name: seedName,
        priceUsd: null,
        notes: null,
        categoryId: null,
        screenshotUrl: target.screenshotUrl,
        productUrl: target.productUrl,
        storeId: target.storeId,
        orderByDate: target.orderByDate,
        shippingEta: target.shippingEta,
        destination: target.destination,
        priority: target.priority,
        forWhom: target.forWhom,
      })
      .returning();

    // Demote target into a child of the new parent; its visual fields move up.
    await db
      .update(products)
      .set({
        parentId: newParent.id,
        screenshotUrl: null,
        productUrl: null,
        // Children inherit destination/priority from parent at render — store both
        destination: target.destination,
        priority: target.priority,
        updatedAt: new Date(),
      })
      .where(eq(products.id, target.id));

    parentId = newParent.id;
  }

  // Insert new items as children of the (existing or freshly-created) parent
  const parent = await db.query.products.findFirst({
    where: eq(products.id, parentId),
    with: { children: true },
  });

  await db.insert(products).values(
    parsed.items.map((it) => ({
      parentId,
      name: it.name,
      priceUsd: priceToString(it.priceUsd),
      notes: it.notes ?? null,
      categoryId: it.categoryId,
      forWhom: it.forWhom ?? null,
      destination: parent?.destination ?? "either",
      priority: parent?.priority ?? "normal",
    }))
  );

  // Bump parent name to reflect new count (if it ends in "xN")
  if (parent) {
    const newCount = (parent.children?.length ?? 0) + parsed.items.length;
    const updatedName = /x\d+$/.test(parent.name)
      ? parent.name.replace(/x\d+$/, `x${newCount}`)
      : parent.name;
    if (updatedName !== parent.name) {
      await db
        .update(products)
        .set({ name: updatedName, updatedAt: new Date() })
        .where(eq(products.id, parentId));
    }
  }

  revalidatePath("/");
  return parentId;
}

// ----- Toggle / Delete ----------------------------------------------------

export async function togglePurchased(id: number, purchased: boolean) {
  const db = getDb();
  await db
    .update(products)
    .set({
      purchased,
      purchasedAt: purchased ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(products.id, id));
  revalidatePath("/");
}

export async function deleteProduct(id: number) {
  const db = getDb();
  // children cascade via FK
  await db.delete(products).where(eq(products.id, id));
  revalidatePath("/");
}

// ----- Extract -----------------------------------------------------------

export async function extractFromScreenshot(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new Error("Missing file");
  }
  if (!file.type.startsWith("image/")) {
    throw new Error("File must be an image");
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  const ext = file.name.split(".").pop() ?? "png";
  const blobName = `screenshots/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${ext}`;
  const blob = await put(blobName, buffer, {
    access: "public",
    contentType: file.type,
  });

  const db = getDb();
  const [allCats, allStores] = await Promise.all([
    db.query.categories.findMany(),
    db.query.stores.findMany(),
  ]);

  const imageDataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;

  const extracted = await extractProductFromScreenshot({
    imageDataUrl,
    categoryNames: allCats.map((c) => c.name),
    storeNames: allStores.map((s) => s.name),
  });

  const matchedStoreId = extracted.suggestedStore
    ? allStores.find(
        (s) => s.name.toLowerCase() === extracted.suggestedStore!.toLowerCase()
      )?.id ?? null
    : null;

  const itemsWithMatches = extracted.items.map((it) => ({
    ...it,
    matchedCategoryId: it.suggestedCategory
      ? allCats.find(
          (c) => c.name.toLowerCase() === it.suggestedCategory!.toLowerCase()
        )?.id ?? null
      : null,
  }));

  return {
    screenshotUrl: blob.url,
    extracted,
    matchedStoreId,
    itemsWithMatches,
  };
}

// ----- Category / Store -------------------------------------------------

export async function createCategory(name: string, emoji?: string) {
  const db = getDb();
  const [row] = await db
    .insert(categories)
    .values({ name, emoji: emoji ?? null, sortOrder: 999 })
    .returning();
  revalidatePath("/");
  return row;
}

export async function createStore(name: string, websiteUrl?: string) {
  const db = getDb();
  const [row] = await db
    .insert(stores)
    .values({
      name,
      websiteUrl: websiteUrl ?? null,
      isOnline: !!websiteUrl,
    })
    .returning();
  revalidatePath("/");
  return row;
}

"use server";

import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { products, categories, stores } from "@/db/schema";
import { extractProductFromScreenshot } from "@/ai/extract-product";

const CreateProductSchema = z.object({
  name: z.string().min(1),
  priceUsd: z
    .union([z.string(), z.number(), z.null()])
    .transform((v) => (v === null || v === "" ? null : Number(v)))
    .refine((v) => v === null || (!Number.isNaN(v) && v >= 0)),
  notes: z.string().nullable().optional(),
  screenshotUrl: z.string().url().nullable().optional(),
  productUrl: z.string().url().nullable().optional().or(z.literal("")),
  categoryId: z
    .union([z.string(), z.number(), z.null()])
    .transform((v) => (v === null || v === "" ? null : Number(v))),
  storeId: z
    .union([z.string(), z.number(), z.null()])
    .transform((v) => (v === null || v === "" ? null : Number(v))),
  orderByDate: z.string().nullable().optional(),
  priority: z.enum(["urgent", "normal", "low"]).default("normal"),
  destination: z.enum(["davis", "sf", "either"]).default("either"),
  forWhom: z.string().nullable().optional(),
});

export async function createProduct(input: unknown) {
  const parsed = CreateProductSchema.parse(input);
  const db = getDb();
  const [row] = await db
    .insert(products)
    .values({
      name: parsed.name,
      priceUsd: parsed.priceUsd?.toString() ?? null,
      notes: parsed.notes ?? null,
      screenshotUrl: parsed.screenshotUrl ?? null,
      productUrl: parsed.productUrl || null,
      categoryId: parsed.categoryId,
      storeId: parsed.storeId,
      orderByDate: parsed.orderByDate || null,
      priority: parsed.priority,
      destination: parsed.destination,
      forWhom: parsed.forWhom ?? null,
    })
    .returning();
  revalidatePath("/");
  return row;
}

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
  await db.delete(products).where(eq(products.id, id));
  revalidatePath("/");
}

export async function extractFromScreenshot(
  formData: FormData
): Promise<{
  screenshotUrl: string;
  extracted: Awaited<ReturnType<typeof extractProductFromScreenshot>>;
  matchedCategoryId: number | null;
  matchedStoreId: number | null;
}> {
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

  const matchedCategoryId = extracted.suggestedCategory
    ? allCats.find(
        (c) =>
          c.name.toLowerCase() === extracted.suggestedCategory!.toLowerCase()
      )?.id ?? null
    : null;

  const matchedStoreId = extracted.suggestedStore
    ? allStores.find(
        (s) => s.name.toLowerCase() === extracted.suggestedStore!.toLowerCase()
      )?.id ?? null
    : null;

  return {
    screenshotUrl: blob.url,
    extracted,
    matchedCategoryId,
    matchedStoreId,
  };
}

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

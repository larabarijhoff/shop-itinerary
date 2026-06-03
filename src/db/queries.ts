import "server-only";
import { desc, asc, eq } from "drizzle-orm";
import { getDb } from "./index";
import { products, categories, stores } from "./schema";

export async function getAllProducts() {
  const db = getDb();
  return db.query.products.findMany({
    with: { category: true, store: true },
    orderBy: [asc(products.purchased), desc(products.createdAt)],
  });
}

export async function getAllCategories() {
  const db = getDb();
  return db.query.categories.findMany({
    orderBy: [asc(categories.sortOrder), asc(categories.name)],
  });
}

export async function getAllStores() {
  const db = getDb();
  return db.query.stores.findMany({
    orderBy: [asc(stores.name)],
  });
}

export async function getProductsForTimeline() {
  const db = getDb();
  return db.query.products.findMany({
    with: { category: true, store: true },
    where: (p, { and, isNotNull, eq: equals }) =>
      and(isNotNull(p.orderByDate), equals(p.purchased, false)),
    orderBy: [asc(products.orderByDate)],
  });
}

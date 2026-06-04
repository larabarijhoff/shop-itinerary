import "server-only";
import { desc, asc, isNull } from "drizzle-orm";
import { getDb } from "./index";
import { products, categories, stores } from "./schema";

export async function getAllProducts() {
  const db = getDb();
  return db.query.products.findMany({
    where: isNull(products.parentId),
    with: {
      category: true,
      store: true,
      children: {
        with: { category: true },
        orderBy: [asc(products.id)],
      },
    },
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

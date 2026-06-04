import {
  pgTable,
  serial,
  text,
  numeric,
  integer,
  boolean,
  date,
  timestamp,
  pgEnum,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const destinationEnum = pgEnum("destination", ["davis", "sf", "either"]);
export const priorityEnum = pgEnum("priority", ["urgent", "normal", "low"]);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  emoji: text("emoji"),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const stores = pgTable("stores", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  websiteUrl: text("website_url"),
  isOnline: boolean("is_online").default(false).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  parentId: integer("parent_id").references((): AnyPgColumn => products.id, {
    onDelete: "cascade",
  }),
  name: text("name").notNull(),
  priceUsd: numeric("price_usd", { precision: 10, scale: 2 }),
  notes: text("notes"),
  screenshotUrl: text("screenshot_url"),
  productUrl: text("product_url"),
  categoryId: integer("category_id").references(() => categories.id, {
    onDelete: "set null",
  }),
  storeId: integer("store_id").references(() => stores.id, {
    onDelete: "set null",
  }),
  orderByDate: date("order_by_date"),
  shippingEta: text("shipping_eta"),
  priority: priorityEnum("priority").default("normal").notNull(),
  destination: destinationEnum("destination").default("either").notNull(),
  forWhom: text("for_whom"),
  purchased: boolean("purchased").default(false).notNull(),
  purchasedAt: timestamp("purchased_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  store: one(stores, {
    fields: [products.storeId],
    references: [stores.id],
  }),
  parent: one(products, {
    fields: [products.parentId],
    references: [products.id],
    relationName: "parentChildren",
  }),
  children: many(products, {
    relationName: "parentChildren",
  }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const storesRelations = relations(stores, ({ many }) => ({
  products: many(products),
}));

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type Store = typeof stores.$inferSelect;

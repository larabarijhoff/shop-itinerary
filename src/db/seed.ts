import { getDb } from "./index";
import { categories, stores } from "./schema";

const SEED_CATEGORIES: Array<{ name: string; emoji: string; sortOrder: number }> = [
  { name: "Makeup", emoji: "💄", sortOrder: 10 },
  { name: "Skincare", emoji: "🧴", sortOrder: 20 },
  { name: "Hair", emoji: "💇", sortOrder: 30 },
  { name: "Perfume", emoji: "🌸", sortOrder: 40 },
  { name: "Ropa", emoji: "👕", sortOrder: 50 },
  { name: "Calzado", emoji: "👟", sortOrder: 60 },
  { name: "Activewear", emoji: "🏋️", sortOrder: 70 },
  { name: "Lencería", emoji: "🩲", sortOrder: 80 },
  { name: "Joyería", emoji: "💍", sortOrder: 90 },
  { name: "Tech", emoji: "📱", sortOrder: 100 },
  { name: "Suplementos / farmacia", emoji: "💊", sortOrder: 110 },
  { name: "Snacks", emoji: "🍫", sortOrder: 120 },
  { name: "Casa", emoji: "🏠", sortOrder: 130 },
  { name: "Books", emoji: "📚", sortOrder: 140 },
  { name: "Regalos", emoji: "🎁", sortOrder: 150 },
];

const SEED_STORES: Array<{
  name: string;
  websiteUrl: string | null;
  isOnline: boolean;
  notes: string | null;
}> = [
  { name: "Sephora", websiteUrl: "https://www.sephora.com", isOnline: true, notes: null },
  { name: "Ulta", websiteUrl: "https://www.ulta.com", isOnline: true, notes: null },
  { name: "Amazon", websiteUrl: "https://www.amazon.com", isOnline: true, notes: null },
  { name: "Target", websiteUrl: "https://www.target.com", isOnline: true, notes: null },
  { name: "CVS", websiteUrl: "https://www.cvs.com", isOnline: false, notes: "Farmacia" },
  { name: "Walgreens", websiteUrl: "https://www.walgreens.com", isOnline: false, notes: "Farmacia" },
  { name: "Lululemon", websiteUrl: "https://shop.lululemon.com", isOnline: true, notes: null },
  { name: "Gymshark", websiteUrl: "https://www.gymshark.com", isOnline: true, notes: null },
  { name: "Alo", websiteUrl: "https://www.aloyoga.com", isOnline: true, notes: null },
  { name: "Victoria's Secret", websiteUrl: "https://www.victoriassecret.com", isOnline: true, notes: null },
  { name: "Aerie", websiteUrl: "https://www.ae.com/aerie", isOnline: true, notes: null },
  { name: "SKIMS", websiteUrl: "https://skims.com", isOnline: true, notes: null },
  { name: "Apple", websiteUrl: "https://www.apple.com", isOnline: true, notes: null },
  { name: "Nike", websiteUrl: "https://www.nike.com", isOnline: true, notes: null },
  { name: "Adidas", websiteUrl: "https://www.adidas.com", isOnline: true, notes: null },
];

async function main() {
  const db = getDb();
  console.log("Seeding categories...");
  for (const c of SEED_CATEGORIES) {
    await db.insert(categories).values(c).onConflictDoNothing();
  }
  console.log("Seeding stores...");
  for (const s of SEED_STORES) {
    await db.insert(stores).values(s).onConflictDoNothing();
  }
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

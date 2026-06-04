import { generateObject } from "ai";
import { z } from "zod";

const ExtractedItemSchema = z.object({
  name: z
    .string()
    .nullable()
    .describe(
      "Product name without brand prefix (e.g. 'Soft Pinch Liquid Blush')"
    ),
  brand: z
    .string()
    .nullable()
    .describe("Brand or maker name (e.g. 'Rare Beauty', 'CAKES')"),
  priceUsd: z
    .number()
    .nullable()
    .describe(
      "Numeric price in USD for this single line item. Use the discounted price if a strikethrough original is visible, never the strikethrough."
    ),
  suggestedCategory: z
    .string()
    .nullable()
    .describe(
      "Exact name of the best matching category from the provided list, or null."
    ),
  notes: z
    .string()
    .nullable()
    .describe(
      "Color, shade, size, variant, kit type, or any per-item detail worth remembering."
    ),
});

export const ExtractedScreenshotSchema = z.object({
  kind: z
    .enum(["single", "order", "list"])
    .describe(
      "Classify the screenshot:\n" +
        "- 'single': a single product detail page (one big image, one title, one price). Return 1 item.\n" +
        "- 'order': a checkout/cart/order summary from ONE seller with multiple line items (each with name + price, often a total at bottom). Return 1 item per visible line.\n" +
        "- 'list': a plain text list / todo / wishlist / iPhone Notes checklist of things to buy, with no seller and usually no prices. Return 1 item per list entry."
    ),
  suggestedStore: z
    .string()
    .nullable()
    .describe(
      "Where this is sold: store or site name. Pick from the provided list if it matches, otherwise extract the actual seller. Null for 'list' kind (no seller visible)."
    ),
  productUrl: z
    .string()
    .nullable()
    .describe(
      "URL of the product page or order page if visible anywhere in the screenshot."
    ),
  shippingEta: z
    .string()
    .nullable()
    .describe(
      "Shipping/delivery time as it appears, e.g. '5-7 business days', 'Free 2-day shipping', 'Faster Shipping 3-5 business days'. Null if not visible."
    ),
  items: z
    .array(ExtractedItemSchema)
    .min(1)
    .describe(
      "Always at least one entry. For 'single' return 1 item with the main product. For 'order' return one entry per line item visible (do not collapse duplicates by quantity). For 'list' return one entry per text line / checkbox, trimming bullets and checkboxes — the name is the user's free-text description (often vague, may end in '?', may include a brand or not)."
    ),
});

export type ExtractedScreenshot = z.infer<typeof ExtractedScreenshotSchema>;
export type ExtractedItem = z.infer<typeof ExtractedItemSchema>;

interface ExtractInput {
  imageDataUrl: string;
  categoryNames: string[];
  storeNames: string[];
}

export async function extractProductFromScreenshot({
  imageDataUrl,
  categoryNames,
  storeNames,
}: ExtractInput): Promise<ExtractedScreenshot> {
  const result = await generateObject({
    model: "anthropic/claude-haiku-4.5",
    schema: ExtractedScreenshotSchema,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text:
              "You are helping Lara build a shopping list for her trip to the US. " +
              "She's sending you a screenshot. Classify it into `kind`:\n\n" +
              "  • `single` — a single product page (one big image, one title, one price)\n" +
              "  • `order` — a checkout/cart from ONE seller with multiple priced line items\n" +
              "  • `list` — a plain text wishlist/todo (e.g. iPhone Notes) with checkbox or bullet entries, no seller, usually no prices\n\n" +
              "Return at least one entry in `items` regardless of kind. For 'list', each text line / checkbox becomes its own item — keep the original wording even if vague (e.g. 'color science spf foundation?', 'Geles', 'Respuestos Gillette').\n\n" +
              "Be precise — only fill fields when confident, leave null otherwise. Do not convert currencies — if the price isn't visibly in USD, leave priceUsd null.\n\n" +
              `Categories available: ${categoryNames.join(", ")}\n` +
              `Stores commonly used: ${storeNames.join(", ")}`,
          },
          { type: "image", image: imageDataUrl },
        ],
      },
    ],
    providerOptions: {
      gateway: {
        tags: ["feature:extract-product"],
      },
    },
  });

  return result.object;
}

import { generateObject } from "ai";
import { z } from "zod";

export const ExtractedProductSchema = z.object({
  name: z
    .string()
    .nullable()
    .describe("Product name (without brand, e.g. 'Soft Pinch Liquid Blush')"),
  brand: z
    .string()
    .nullable()
    .describe("Brand or maker name (e.g. 'Rare Beauty', 'Sephora Collection')"),
  priceUsd: z
    .number()
    .nullable()
    .describe(
      "Numeric price in USD. Ignore strikethrough/original prices, use the current/sale price."
    ),
  suggestedCategory: z
    .string()
    .nullable()
    .describe(
      "Exact name of the best matching category from the provided list. Null if none fit well."
    ),
  suggestedStore: z
    .string()
    .nullable()
    .describe(
      "Where this is sold: the store/site name (e.g. Sephora, Amazon, the brand's own site). Pick from the provided list if it matches, otherwise extract the actual seller."
    ),
  productUrl: z
    .string()
    .nullable()
    .describe("URL of the product page if visible anywhere in the screenshot."),
  notes: z
    .string()
    .nullable()
    .describe(
      "Color, shade, size, variant, or any other detail worth remembering."
    ),
});

export type ExtractedProduct = z.infer<typeof ExtractedProductSchema>;

interface ExtractInput {
  imageDataUrl: string;
  categoryNames: string[];
  storeNames: string[];
}

export async function extractProductFromScreenshot({
  imageDataUrl,
  categoryNames,
  storeNames,
}: ExtractInput): Promise<ExtractedProduct> {
  const result = await generateObject({
    model: "anthropic/claude-haiku-4.5",
    schema: ExtractedProductSchema,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text:
              "You are helping Lara build a shopping list for her trip to the US. " +
              "She's sending you a screenshot of a product she wants to buy. " +
              "Extract the fields. Be precise — only fill a field if you're confident; " +
              "leave it null otherwise.\n\n" +
              `Categories available: ${categoryNames.join(", ")}\n` +
              `Stores commonly used: ${storeNames.join(", ")}\n\n` +
              "If the screenshot shows a price in another currency, do NOT convert — leave priceUsd null.",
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

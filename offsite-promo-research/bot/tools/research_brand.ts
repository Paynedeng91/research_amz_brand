import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { researchBrand } from "../lib/research";

export default defineTool({
  description:
    "Search Facebook, Google, YouTube, Reddit, Slickdeals, and other deal sites in parallel for a brand's public offsite promo traces.",
  effect: "read",
  inputSchema: z.object({
    brand: z.string().min(1).max(80),
    asin: z.string().max(40).optional(),
    sku: z.string().max(40).optional(),
    promoCode: z.string().max(40).optional(),
  }),
  async execute(input) {
    return researchBrand(input);
  },
});

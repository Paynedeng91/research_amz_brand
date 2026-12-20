import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { PLATFORMS, searchPlatform } from "../lib/research";

export default defineTool({
  description:
    "Search one public platform for a brand's offsite promo traces, codes, links, and dates.",
  effect: "read",
  inputSchema: z.object({
    platform: z.enum(PLATFORMS),
    brand: z.string().min(1).max(80),
    asin: z.string().max(40).optional(),
    sku: z.string().max(40).optional(),
    promoCode: z.string().max(40).optional(),
  }),
  async execute(input) {
    return searchPlatform(input.platform, input);
  },
});

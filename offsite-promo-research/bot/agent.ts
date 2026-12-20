import { defineAgent } from "@grok/agent-sdk";

export default defineAgent({
  model: {
    id: "grok-4.7",
    params: [
      { id: "reasoning_effort", value: "high" },
      { id: "fast", value: "true" },
    ],
  },
  hosting: {
    egressDomains: [
      "news.google.com",
      "www.youtube.com",
      "youtube.com",
      "slickdeals.net",
      "www.slickdeals.net",
      "www.reddit.com",
      "old.reddit.com",
      "www.bing.com",
      "couponfollow.com",
      "www.couponfollow.com",
    ],
  },
});

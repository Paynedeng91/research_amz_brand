import { defineEval, includes } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description: "品牌调研会委派平台子代理，并调用公开检索工具。",
  async test(t) {
    await t.send("请调研品牌 Anker 做过哪些站外促销。只查公开网页。");
    t.succeeded();
    t.calledSubagent("facebook");
    t.calledTool("search_platform");
    t.check(t.reply, includes(/Anker|平台|无公开记录/));
  },
});

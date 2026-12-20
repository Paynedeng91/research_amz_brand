# 站外促销调研

输入品牌名，检索公开网页上的促销痕迹。

原有平台：Facebook、Google、YouTube、Reddit、Slickdeals、其他优惠站。

优惠聚合与社区：DealNews、Brad's Deals、Ben's Bargains、Dealigg、FatWallet、Woot、Reddit r/deals、r/buildapcsales、r/frugal。

优惠券与返现：RetailMeNot、Coupons.com、Honey、Rakuten、Ibotta、Capital One Shopping、CouponFollow、Dealspotr。

品类与编辑推荐：Hip2Save、Krazy Coupon Lady、9to5Toys、TechBargains、The Verge、CNET、Wirecutter、Groupon。

价格追踪单独列出，并标明为 Amazon 价格历史，不是站外促销痕迹：CamelCamelCamel、Keepa。

FatWallet 若已跳转到 Rakuten，看板会写明没有独立的公开站点。某个站点检索失败或被拦截、并且公开资讯也没有记录时，卡片会显示「未能完成公开检索」和拦截原因。站点可以检索但没有该品牌记录时，显示「无公开记录」。卡片不会留空白。

## 打开看板

```bash
cd offsite-promo-research
npm install
npm run dashboard
```

浏览器打开 http://127.0.0.1:4780/ 或 http://127.0.0.1:4780/promo/ 。默认只监听 127.0.0.1。若要改监听地址或端口，设置环境变量 HOST 和 PORT。放在反向代理后面时，可以继续只监听本机。

可选填写 ASIN、SKU 或优惠码。看板只使用公开网页，不登录站点。检索完成后，结果上方有三张分类卡：发现公开痕迹、无公开记录、未能完成公开检索，括号里是该类站点数量。点选一张卡只看这一类；再点一次，或点「全部」，会重新显示全部结果。

## 检查

```bash
npx --yes "@grok/agent-sdk@0.8.4" validate --dir .
npx --yes "@grok/agent-sdk@0.8.4" info --dir . --json
npx --yes "@grok/agent-sdk@0.8.4" tool call research_brand --dir . --input '{"brand":"Anker"}'
npx --yes "@grok/agent-sdk@0.8.4" eval --dir . --list
npx tsc --noEmit
```

# 站外促销调研

输入品牌名，检索 Facebook、Google、YouTube、Reddit、Slickdeals 和其他优惠站上的公开促销痕迹。

## 打开看板

```bash
cd offsite-promo-research
npm install
npm run dashboard
```

浏览器打开 http://127.0.0.1:4780 。

可选填写 ASIN、SKU 或优惠码。看板只使用公开网页，不登录站点。

## 检查

```bash
npx --yes "@grok/agent-sdk@0.8.4" validate --dir .
npx --yes "@grok/agent-sdk@0.8.4" info --dir . --json
npx --yes "@grok/agent-sdk@0.8.4" tool call research_brand --dir . --input '{"brand":"Anker"}'
npx --yes "@grok/agent-sdk@0.8.4" eval --dir . --list
npx tsc --noEmit
```

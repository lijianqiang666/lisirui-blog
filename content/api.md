---
title: "公益 API"
date: 2026-12-31
draft: false
tags: ["公益API","免费API","Cloudflare Workers"]
description: "免费公益 API，无需注册：时间戳、UUID、哈希、Base64、随机密码、骰子、一言等 18 个接口，支持 CORS"
---

免费、无需注册的公益 API，基于 Cloudflare Workers。单 IP 限流 60 次/分钟，超限返回 429。无 SLA，请勿恶意刷量。

**基础地址**：`https://lisirui-api.moqingmo.workers.dev`

统一响应格式：`{"code":0,"message":"ok","data":{...}}`，失败时 code 为错误码、data 为 null。

## 接口清单

| 接口 | 说明 | 示例 |
|---|---|---|
| `GET /v1/status` | 服务状态 | [/v1/status](https://lisirui-api.moqingmo.workers.dev/v1/status) |
| `GET /v1/time` | 当前时间戳与北京时间 | [/v1/time](https://lisirui-api.moqingmo.workers.dev/v1/time) |
| `GET /v1/time/convert?ts=` | 秒级时间戳转日期 | [/v1/time/convert?ts=1767225600](https://lisirui-api.moqingmo.workers.dev/v1/time/convert?ts=1767225600) |
| `GET /v1/uuid?count=` | 生成 UUID（最多 10 个） | [/v1/uuid?count=3](https://lisirui-api.moqingmo.workers.dev/v1/uuid?count=3) |
| `GET /v1/random?min=&max=&count=` | 范围随机整数（最多 100 个） | [/v1/random?min=1&max=100](https://lisirui-api.moqingmo.workers.dev/v1/random?min=1&max=100) |
| `GET /v1/ip` | 你的 IP 与归属地 | [/v1/ip](https://lisirui-api.moqingmo.workers.dev/v1/ip) |
| `GET /v1/blog/posts?limit=` | 社区已发布帖子（最多 20） | [/v1/blog/posts](https://lisirui-api.moqingmo.workers.dev/v1/blog/posts) |
| `GET /v1/blog/stats` | 社区帖子/评论计数 | [/v1/blog/stats](https://lisirui-api.moqingmo.workers.dev/v1/blog/stats) |

| `GET /v1/quote` | 随机一言 | [/v1/quote](https://lisirui-api.moqingmo.workers.dev/v1/quote) |
| `GET /v1/hash?text=&algo=` | 哈希（sha1/256/384/512） | [/v1/hash?text=hello](https://lisirui-api.moqingmo.workers.dev/v1/hash?text=hello) |
| `GET /v1/base64?text=&mode=` | Base64 编解码 | [/v1/base64?text=hello](https://lisirui-api.moqingmo.workers.dev/v1/base64?text=hello) |
| `GET /v1/password?length=` | 随机强密码 | [/v1/password](https://lisirui-api.moqingmo.workers.dev/v1/password) |
| `GET /v1/color` | 随机颜色 | [/v1/color](https://lisirui-api.moqingmo.workers.dev/v1/color) |
| `GET /v1/dice?sides=&count=` | 掷骰子 | [/v1/dice](https://lisirui-api.moqingmo.workers.dev/v1/dice) |
| `GET /v1/coin` | 抛硬币 | [/v1/coin](https://lisirui-api.moqingmo.workers.dev/v1/coin) |
| `GET /v1/emoji` | 随机表情 | [/v1/emoji](https://lisirui-api.moqingmo.workers.dev/v1/emoji) |
| `GET /v1/ua` | 你的 User-Agent | [/v1/ua](https://lisirui-api.moqingmo.workers.dev/v1/ua) |
| `GET /v1/countdown?to=` | 日期倒计时（天） | [/v1/countdown?to=2027-01-01](https://lisirui-api.moqingmo.workers.dev/v1/countdown?to=2027-01-01) |

## 调用示例

```js
const res = await fetch("https://lisirui-api.moqingmo.workers.dev/v1/time");
const { data } = await res.json();
console.log(data.beijing);
```

支持跨域（CORS `*`），仅 GET。错误码：40001 参数错误、40401 接口不存在、40501 方法不支持、42901 触发限流、50201 上游异常。

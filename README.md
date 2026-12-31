# 坚强的博客

Hugo + [PaperMod](https://github.com/adityatelange/hugo-PaperMod)（MIT）静态博客，部署在 Cloudflare Pages，注册登录由 Supabase Auth 提供。

## 本地运行

```bash
git submodule update --init --recursive
hugo server -D
```

## 部署

Cloudflare Pages 连接本仓库：构建命令 `hugo --gc --minify`，输出目录 `public`，环境变量 `HUGO_VERSION=0.173.2`。

## 阶段规划

1. 静态博客 + 注册登录（当前）
2. 评论、点赞、举报、管理后台
3. 用户发帖（先审后发）
4. 公益 API（Cloudflare Workers 网关）

数据库结构见 `supabase/schema.sql`。

// 坚强的博客公益 API（Cloudflare Workers）
// 免费、无需注册、单 IP 限流 60 次/分钟。文档见博客 /api/ 页面。
const SUPABASE_URL = "https://gkqcfiijstohwdbonfhe.supabase.co";
const SUPABASE_KEY = "sb_publishable_z6mMQvtPWDmVYuyN2FSXsA_esbdT9wH";
const RATE_LIMIT = 60; // 每 IP 每分钟

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff", ...CORS, ...extra },
  });
}
const ok = (data, extra) => json({ code: 0, message: "ok", data }, 200, extra);
const fail = (status, code, message, extra) => json({ code, message, data: null }, status, { "Cache-Control": "no-store", ...extra });

// 近似限流：Cache API 按 IP+分钟计数（边缘节点内有效，足够挡刷量）
async function rateLimited(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const bucket = Math.floor(Date.now() / 60000);
  const key = new Request(`https://rate-limit.internal/${encodeURIComponent(ip)}/${bucket}`);
  const cache = caches.default;
  const hit = await cache.match(key);
  const count = hit ? parseInt(await hit.text(), 10) || 0 : 0;
  if (count >= RATE_LIMIT) return true;
  await cache.put(key, new Response(String(count + 1), { headers: { "Cache-Control": "max-age=70" } }));
  return false;
}

async function supabase(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) throw new Error("upstream");
  return res.json();
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "GET" && request.method !== "HEAD")
      return fail(405, 40501, "只支持 GET 请求");
    if (await rateLimited(request))
      return fail(429, 42901, "请求过于频繁，请稍后重试", { "Retry-After": "60" });

    try {
      if (path === "/" || path === "/v1") {
        return ok({
          name: "坚强的博客公益 API", version: "v1",
          endpoints: ["/v1/status", "/v1/time", "/v1/time/convert?ts=1767225600", "/v1/uuid?count=1",
            "/v1/random?min=1&max=100&count=1", "/v1/ip", "/v1/blog/posts?limit=20", "/v1/blog/stats"],
          docs: "https://lisirui.pages.dev/api/",
        }, { "Cache-Control": "public, max-age=300" });
      }
      if (path === "/v1/status") return ok({ status: "ok", version: "v1" }, { "Cache-Control": "public, max-age=30" });
      if (path === "/v1/time") {
        const now = new Date();
        return ok({ timestamp: Math.floor(now.getTime() / 1000), timestamp_ms: now.getTime(), iso: now.toISOString(),
          beijing: now.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false }) },
          { "Cache-Control": "no-store" });
      }
      if (path === "/v1/time/convert") {
        const ts = Number(url.searchParams.get("ts"));
        if (!Number.isFinite(ts) || ts < 0 || ts > 4102444800) return fail(400, 40001, "ts 需为 0~4102444800 的秒级时间戳");
        const d = new Date(ts * 1000);
        return ok({ timestamp: ts, iso: d.toISOString(),
          beijing: d.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false }) });
      }
      if (path === "/v1/uuid") {
        const count = Math.min(10, Math.max(1, parseInt(url.searchParams.get("count") || "1", 10) || 1));
        return ok({ uuids: Array.from({ length: count }, () => crypto.randomUUID()) }, { "Cache-Control": "no-store" });
      }
      if (path === "/v1/random") {
        const min = parseInt(url.searchParams.get("min") || "1", 10);
        const max = parseInt(url.searchParams.get("max") || "100", 10);
        const count = Math.min(100, Math.max(1, parseInt(url.searchParams.get("count") || "1", 10) || 1));
        if (!Number.isFinite(min) || !Number.isFinite(max) || min > max || max - min > 1e9)
          return fail(400, 40001, "min/max 不合法");
        const buf = new Uint32Array(count);
        crypto.getRandomValues(buf);
        return ok({ numbers: [...buf].map((n) => min + (n % (max - min + 1))) }, { "Cache-Control": "no-store" });
      }
      if (path === "/v1/ip") {
        const cf = request.cf || {};
        return ok({ ip: request.headers.get("CF-Connecting-IP") || null,
          country: cf.country || null, region: cf.region || null, city: cf.city || null,
          asn: cf.asn || null, isp: cf.asOrganization || null }, { "Cache-Control": "no-store" });
      }
      if (path === "/v1/blog/posts") {
        const limit = Math.min(20, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10) || 20));
        const posts = await supabase(`user_posts?select=id,title,published_at&status=eq.approved&order=published_at.desc&limit=${limit}`);
        return ok({ posts: posts.map((p) => ({ ...p, url: `https://lisirui.pages.dev/community-post/?id=${p.id}` })) },
          { "Cache-Control": "public, max-age=300" });
      }
      if (path === "/v1/blog/stats") {
        const [posts, comments] = await Promise.all([
          supabase("user_posts?select=id&status=eq.approved"),
          supabase("comments?select=id&status=eq.published"),
        ]);
        return ok({ community_posts: posts.length, comments: comments.length },
          { "Cache-Control": "public, max-age=300" });
      }
      return fail(404, 40401, "接口不存在，见 /v1 查看清单");
    } catch (e) {
      return fail(502, 50201, "上游服务异常，请稍后重试");
    }
  },
};

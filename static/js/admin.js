import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const cfg = window.BLOG_AUTH_CONFIG || {};
const supabase = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
const statusEl = document.getElementById("admin-status");
const say = (m) => { statusEl.textContent = m || ""; };
const STATUS = { pending: "待审核", approved: "已发布", rejected: "已驳回", removed: "已下架" };
const fmt = (t) => new Date(t).toLocaleString("zh-CN", { hour12: false });

function btn(label, fn) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = label;
  b.style.cssText = "margin:.3rem .4rem 0 0;padding:.3rem .9rem;border:1px solid var(--border);border-radius:8px;background:var(--entry);color:var(--primary);cursor:pointer";
  b.onclick = fn; return b;
}
function row(title, meta, ops) {
  const div = document.createElement("div");
  div.style.cssText = "padding:.7rem 0;border-bottom:1px solid var(--border)";
  const t = document.createElement("div"); t.textContent = title; t.style.fontWeight = "600";
  const m = document.createElement("div");
  m.style.cssText = "font-size:.9em;opacity:.8;margin-top:.2rem;white-space:pre-wrap";
  m.textContent = meta;
  div.append(t, m);
  if (ops) div.append(...ops);
  return div;
}
async function review(id, action) {
  let note = null;
  if (action === "rejected") { note = prompt("驳回原因（可空）") || null; }
  const { error } = await supabase.rpc("review_post", { p_id: id, p_action: action, p_note: note });
  say(error ? "操作失败：" + error.message : "已处理。");
  if (!error) loadAll();
}
async function loadAll() {
  const [posts, comments, users, likes, views] = await Promise.all([
    supabase.from("user_posts").select("id,title,content,status,review_note,created_at,profiles!user_posts_author_id_fkey(username,display_name)").order("created_at", { ascending: false }).limit(100),
    supabase.from("comments").select("id,post_slug,content,status,created_at,profiles!comments_user_id_fkey(username,display_name)").order("created_at", { ascending: false }).limit(50),
    supabase.from("profiles").select("username,display_name,role,created_at").order("created_at", { ascending: false }).limit(100),
    supabase.from("post_likes").select("post_slug"),
    supabase.from("page_views").select("path,ip,ua,referrer,created_at").order("created_at", { ascending: false }).limit(200),
  ]);
  const P = posts.data || [], C = comments.data || [], U = users.data || [];
  const stats = [
    ["注册用户", U.length], ["帖子", P.length], ["待审", P.filter(p => p.status === "pending").length],
    ["评论", C.filter(c => c.status === "published").length], ["点赞", (likes.data || []).length],
    ["总访问", (views.data || []).length], ["独立IP", new Set((views.data || []).map(v => v.ip).filter(Boolean)).size],
  ];
  const se = document.getElementById("admin-stats"); se.replaceChildren();
  stats.forEach(([k, v]) => {
    const d = document.createElement("div");
    d.style.cssText = "border:1px solid var(--border);border-radius:8px;padding:.6rem 1rem;text-align:center";
    const n = document.createElement("div"); n.textContent = v; n.style.cssText = "font-size:1.4em;font-weight:700";
    const l = document.createElement("div"); l.textContent = k; l.style.cssText = "font-size:.85em;opacity:.8";
    d.append(n, l); se.append(d);
  });
  const who = (p) => p.profiles?.username || p.profiles?.display_name || "访客";
  const pending = P.filter(p => p.status === "pending");
  const pe = document.getElementById("admin-pending"); pe.replaceChildren();
  if (!pending.length) pe.textContent = "没有待审帖子。";
  pending.forEach(p => pe.append(row(p.title, who(p) + " · " + fmt(p.created_at) + "\n" + p.content.slice(0, 300),
    [btn("通过", () => review(p.id, "approved")), btn("驳回", () => review(p.id, "rejected"))])));
  const ae = document.getElementById("admin-posts"); ae.replaceChildren();
  if (!P.length) ae.textContent = "还没有帖子。";
  P.forEach(p => {
    const ops = p.status === "approved" ? [btn("下架", () => review(p.id, "removed"))]
      : p.status === "removed" ? [btn("恢复发布", () => review(p.id, "approved"))] : [];
    ae.append(row(p.title, who(p) + " · " + STATUS[p.status] + " · " + fmt(p.created_at), ops));
  });
  const ce = document.getElementById("admin-comments"); ce.replaceChildren();
  if (!C.length) ce.textContent = "还没有评论。";
  C.forEach(c => {
    const ops = c.status === "published" ? [btn("删除评论", async () => {
      const { error } = await supabase.from("comments").update({ status: "deleted" }).eq("id", c.id);
      say(error ? "删除失败：" + error.message : "评论已删除。"); if (!error) loadAll();
    })] : [];
    ce.append(row(c.content.slice(0, 120), who(c) + " · " + c.post_slug + " · " + c.status + " · " + fmt(c.created_at), ops));
  });
  const ve = document.getElementById("admin-visits"); ve.replaceChildren();
  const V = views.data || [];
  if (!V.length) ve.textContent = "暂无访问记录。";
  const byPath = {}; V.forEach(v => byPath[v.path] = (byPath[v.path] || 0) + 1);
  Object.entries(byPath).sort((a, b) => b[1] - a[1]).slice(0, 10)
    .forEach(([p, n]) => ve.append(row(p, "访问 " + n + " 次")));
  V.slice(0, 30).forEach(v => ve.append(row(v.ip || "未知IP", v.path + " · " + fmt(v.created_at) + (v.referrer ? " · 来源 " + v.referrer : ""))));
  const ue = document.getElementById("admin-users"); ue.replaceChildren();
  U.forEach(u => ue.append(row((u.username || u.display_name || "用户") + (u.role === "admin" ? "（站长）" : ""),
    (u.display_name || "") + " · 注册于 " + fmt(u.created_at))));
}
(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { statusEl.innerHTML = ""; const a = document.createElement("a"); a.href = "/login/"; a.textContent = "请先登录站长账号"; statusEl.append(a); return; }
  const { data: prof } = await supabase.from("profiles").select("role").eq("id", session.user.id).maybeSingle();
  if (prof?.role !== "admin") { say("这个页面只有站长能看。"); return; }
  say("");
  document.getElementById("admin-main").style.display = "";
  loadAll();
})();

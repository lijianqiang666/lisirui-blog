import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const cfg = window.BLOG_AUTH_CONFIG || {};
const supabase = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
const statusEl = document.getElementById("community-status");
const say = (m) => { statusEl.textContent = m || ""; };
const STATUS = { pending: "待审核", approved: "已发布", rejected: "已驳回", removed: "已下架" };
let me = null, isAdmin = false;

function postRow(p, ops) {
  const div = document.createElement("div");
  div.style.cssText = "padding:.8rem 0;border-bottom:1px solid var(--border)";
  const a = document.createElement("a");
  a.href = "/community-post/?id=" + p.id;
  a.textContent = p.title;
  a.style.fontWeight = "600";
  const meta = document.createElement("div");
  meta.style.cssText = "font-size:.9em;opacity:.8;margin-top:.2rem";
  const who = p.profiles?.username || p.profiles?.display_name || "访客";
  meta.textContent = who + " · " + new Date(p.published_at || p.created_at).toLocaleString("zh-CN", { hour12: false })
    + (p.status !== "approved" ? " · " + STATUS[p.status] : "")
    + (p.review_note ? " · 审核备注：" + p.review_note : "");
  div.append(a, meta);
  if (ops) div.append(ops);
  return div;
}

async function loadList() {
  const { data, error } = await supabase.from("user_posts")
    .select("id,title,status,published_at,created_at,profiles!user_posts_author_id_fkey(username,display_name)")
    .eq("status", "approved").order("published_at", { ascending: false }).limit(100);
  const el = document.getElementById("post-list");
  el.replaceChildren();
  if (error) { el.textContent = "加载失败"; return; }
  if (!data.length) { el.textContent = "还没有已发布的帖子。"; return; }
  data.forEach((p) => el.append(postRow(p)));
}

async function loadMine() {
  const { data } = await supabase.from("user_posts")
    .select("id,title,status,review_note,created_at,profiles!user_posts_author_id_fkey(username,display_name)")
    .eq("author_id", me.id).order("created_at", { ascending: false }).limit(50);
  const el = document.getElementById("mine-list");
  el.replaceChildren();
  if (!data?.length) { el.textContent = "你还没有发过帖子。"; return; }
  data.forEach((p) => el.append(postRow(p)));
}

async function loadPending() {
  const { data } = await supabase.from("user_posts")
    .select("id,title,content,status,created_at,profiles!user_posts_author_id_fkey(username,display_name)")
    .eq("status", "pending").order("created_at", { ascending: true }).limit(50);
  const el = document.getElementById("pending-list");
  el.replaceChildren();
  if (!data?.length) { el.textContent = "没有待审帖子。"; return; }
  data.forEach((p) => {
    const ops = document.createElement("div");
    ops.style.cssText = "margin-top:.4rem;display:flex;gap:.6rem";
    const body = document.createElement("div");
    body.style.cssText = "white-space:pre-wrap;margin-top:.4rem;opacity:.9";
    body.textContent = p.content;
    for (const [label, action] of [["通过", "approved"], ["驳回", "rejected"]]) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = label;
      b.style.cssText = "padding:.3rem 1rem;border-radius:8px;cursor:pointer";
      b.onclick = async () => {
        const note = action === "rejected" ? (prompt("驳回原因（可空）") || null) : null;
        const { error } = await supabase.rpc("review_post", { p_id: p.id, p_action: action, p_note: note });
        say(error ? "审核失败：" + error.message : "已" + label);
        loadPending(); loadList(); if (me) loadMine();
      };
      ops.append(b);
    }
    const row = postRow(p);
    row.append(body, ops);
    el.append(row);
  });
}

document.getElementById("post-submit").addEventListener("click", async () => {
  const title = document.getElementById("post-title").value.trim();
  const content = document.getElementById("post-content").value.trim();
  if (title.length < 2 || content.length < 10) { say("标题至少 2 字、正文至少 10 字"); return; }
  const { error } = await supabase.from("user_posts").insert({ title, content });
  if (error) { say("提交失败：" + error.message); return; }
  document.getElementById("post-title").value = "";
  document.getElementById("post-content").value = "";
  say("已提交，等待站长审核");
  loadMine();
});

(async () => {
  const { data } = await supabase.auth.getUser();
  me = data?.user || null;
  if (me) {
    await supabase.from("profiles").upsert({
      id: me.id,
      username: me.user_metadata?.user_name || null,
      display_name: me.user_metadata?.name || null,
      avatar_url: me.user_metadata?.avatar_url || null
    });
    const { data: prof } = await supabase.from("profiles").select("role").eq("id", me.id).maybeSingle();
    isAdmin = prof?.role === "admin";
    document.getElementById("new-post-box").style.display = "block";
    document.getElementById("mine-box").style.display = "block";
    loadMine();
    if (isAdmin) { document.getElementById("admin-box").style.display = "block"; loadPending(); }
  } else {
    document.getElementById("community-login-tip").style.display = "block";
  }
  loadList();
})();

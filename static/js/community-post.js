import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const cfg = window.BLOG_AUTH_CONFIG || {};
const supabase = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
const id = new URLSearchParams(location.search).get("id");
(async () => {
  if (!id) { document.getElementById("cp-title").textContent = "帖子不存在"; return; }
  const { data: p, error } = await supabase.from("user_posts")
    .select("id,title,content,status,published_at,created_at,profiles!user_posts_author_id_fkey(username,display_name)")
    .eq("id", id).maybeSingle();
  if (error || !p) { document.getElementById("cp-title").textContent = "帖子不存在或未通过审核"; return; }
  document.title = p.title + " | 坚强的博客";
  document.getElementById("cp-title").textContent = p.title;
  const who = p.profiles?.username || p.profiles?.display_name || "访客";
  document.getElementById("cp-meta").textContent = who + " · " +
    new Date(p.published_at || p.created_at).toLocaleString("zh-CN", { hour12: false }) +
    (p.status !== "approved" ? " · " + p.status : "");
  document.getElementById("cp-content").textContent = p.content;
  if (p.status === "approved") {
    const sec = document.getElementById("blog-interact");
    sec.dataset.slug = "community:" + p.id;
    sec.style.display = "block";
    await import("/js/comments.js");
  }
})();

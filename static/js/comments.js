import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const cfg = window.BLOG_AUTH_CONFIG || {};
const root = document.getElementById("blog-interact");
if (root && cfg.supabaseAnonKey && !cfg.supabaseAnonKey.startsWith("__")) {
  const supabase = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const slug = root.dataset.slug;
  const statusEl = document.getElementById("interact-status");
  const likeBtn = document.getElementById("like-btn");
  const likeCount = document.getElementById("like-count");
  const listEl = document.getElementById("comment-list");
  let me = null, isAdmin = false, liked = false;

  const say = (m) => { statusEl.textContent = m || ""; };

  async function loadLikes() {
    const { data } = await supabase.rpc("get_post_likes_count", { p_post_slug: slug });
    likeCount.textContent = data ?? 0;
    if (me) {
      const { data: mine } = await supabase.from("post_likes").select("post_slug")
        .eq("post_slug", slug).eq("user_id", me.id).maybeSingle();
      liked = !!mine;
    }
    likeBtn.firstChild.textContent = liked ? "❤️ 已赞 " : "🤍 点赞 ";
  }

  likeBtn.addEventListener("click", async () => {
    if (!me) { say("登录后才能点赞"); return; }
    if (liked) await supabase.from("post_likes").delete().eq("post_slug", slug).eq("user_id", me.id);
    else {
      const { error } = await supabase.from("post_likes").insert({ post_slug: slug });
      if (error && !String(error.message).includes("duplicate")) { say("点赞失败：" + error.message); return; }
    }
    loadLikes();
  });

  function renderComment(c) {
    const div = document.createElement("div");
    div.style.cssText = "padding:.8rem 0;border-bottom:1px solid var(--border)";
    const head = document.createElement("div");
    head.style.cssText = "font-size:.9em;opacity:.85";
    const who = c.profiles?.username || c.profiles?.display_name || "访客";
    head.textContent = who + " · " + new Date(c.created_at).toLocaleString("zh-CN", { hour12: false });
    const body = document.createElement("div");
    body.style.cssText = "white-space:pre-wrap;margin-top:.3rem";
    body.textContent = c.content;
    div.append(head, body);
    const ops = document.createElement("div");
    ops.style.cssText = "font-size:.85em;margin-top:.3rem;display:flex;gap:1rem";
    if (me && (c.user_id === me.id || isAdmin)) {
      const del = document.createElement("a");
      del.href = "#"; del.textContent = "删除";
      del.onclick = async (e) => { e.preventDefault();
        if (!confirm("删除这条评论？")) return;
        await supabase.from("comments").update({ status: "deleted" }).eq("id", c.id);
        loadComments(); };
      ops.append(del);
    }
    if (me && c.user_id !== me.id) {
      const rep = document.createElement("a");
      rep.href = "#"; rep.textContent = "举报";
      rep.onclick = async (e) => { e.preventDefault();
        const { error } = await supabase.from("comment_reports").insert({ comment_id: c.id });
        say(error ? "已举报过" : "已举报，站长会处理"); };
      ops.append(rep);
    }
    div.append(ops);
    return div;
  }

  async function loadComments() {
    const { data, error } = await supabase.from("comments")
      .select("id,content,created_at,user_id,profiles!comments_user_id_fkey(username,display_name)")
      .eq("post_slug", slug).eq("status", "published")
      .order("created_at", { ascending: true }).limit(200);
    listEl.replaceChildren();
    if (error) { listEl.textContent = "评论加载失败"; return; }
    if (!data.length) { const p = document.createElement("p"); p.style.opacity = ".7"; p.textContent = "还没有评论，来抢沙发。"; listEl.append(p); return; }
    data.forEach((c) => listEl.append(renderComment(c)));
  }

  document.getElementById("comment-submit").addEventListener("click", async () => {
    const input = document.getElementById("comment-input");
    const content = input.value.trim();
    if (!content) { say("评论不能为空"); return; }
    const { error } = await supabase.from("comments").insert({ post_slug: slug, content });
    if (error) { say("发表失败：" + error.message); return; }
    input.value = ""; say("评论已发表"); loadComments();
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
      document.getElementById("comment-box").style.display = "block";
    } else {
      document.getElementById("comment-login-tip").style.display = "block";
    }
    loadLikes(); loadComments();
  })();
}

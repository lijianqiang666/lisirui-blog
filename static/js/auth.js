import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const cfg = window.BLOG_AUTH_CONFIG || {};
const statusEl = document.getElementById("auth-status");
const formEl = document.getElementById("auth-form");
const userEl = document.getElementById("auth-user");
const githubBtn = document.getElementById("auth-github");
const signOutBtn = document.getElementById("auth-signout");
const toggleBtn = document.getElementById("auth-toggle");
const submitBtn = document.getElementById("auth-submit");
let mode = "signin"; // signin | signup

function setStatus(msg, isError) {
  statusEl.textContent = msg || "";
  statusEl.style.color = isError ? "#d33" : "inherit";
}

if (!cfg.supabaseAnonKey || cfg.supabaseAnonKey.startsWith("__")) {
  setStatus("登录功能正在配置中，稍后再来。", true);
  formEl.style.display = "none";
  githubBtn.disabled = true;
} else {
  const supabase = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

  async function renderUser() {
    const { data } = await supabase.auth.getUser();
    const user = data?.user;
    if (user) {
      formEl.style.display = "none";
      githubBtn.style.display = "none";
      toggleBtn.style.display = "none";
      userEl.style.display = "block";
      const name = user.user_metadata?.user_name || user.user_metadata?.name || user.email || user.id;
      document.getElementById("auth-user-name").textContent = name;
      // 同步一份公开资料到 profiles 表（RLS 只允许写自己那行）
      await supabase.from("profiles").upsert({
        id: user.id,
        username: user.user_metadata?.user_name || null,
        display_name: user.user_metadata?.name || null,
        avatar_url: user.user_metadata?.avatar_url || null
      });
    } else {
      formEl.style.display = "block";
      githubBtn.style.display = "block";
      toggleBtn.style.display = "inline";
      userEl.style.display = "none";
    }
  }

  githubBtn.addEventListener("click", async () => {
    setStatus("正在跳转 GitHub 登录…");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: window.location.origin + "/login/" }
    });
    if (error) setStatus("GitHub 登录失败：" + error.message, true);
  });

  toggleBtn.addEventListener("click", () => {
    mode = mode === "signin" ? "signup" : "signin";
    submitBtn.textContent = mode === "signin" ? "登录" : "注册";
    toggleBtn.textContent = mode === "signin" ? "没有账号？去注册" : "已有账号？去登录";
    const resetBtn = document.getElementById("auth-reset"); if (resetBtn) resetBtn.style.display = mode === "signin" ? "inline" : "none";
    setStatus("");
  });

  formEl.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value;
    setStatus(mode === "signin" ? "登录中…" : "注册中…");
    const captchaToken = document.querySelector('[name="cf-turnstile-response"]')?.value || "";
    if (!captchaToken) { setStatus("请先完成人机验证。", true); return; }
    const fn = mode === "signin"
      ? supabase.auth.signInWithPassword({ email, password, options: { captchaToken } })
      : supabase.auth.signUp({ email, password, options: { captchaToken } });
    const { data, error } = await fn;
    if (error) { setStatus(error.message, true); return; }
    if (mode === "signup" && !data.session) {
      setStatus("注册成功，请到邮箱点击验证链接后再登录。");
      return;
    }
    setStatus("成功，欢迎！");
    renderUser();
  });

  signOutBtn.addEventListener("click", async () => {
    await supabase.auth.signOut();
    setStatus("已退出登录。");
    renderUser();
  });

  document.getElementById("auth-reset")?.addEventListener("click", async () => {
    const email = document.getElementById("auth-email").value.trim();
    if (!email) { setStatus("先填邮箱，再点忘记密码。", true); return; }
    const captchaToken = document.querySelector('[name="cf-turnstile-response"]')?.value || "";
    if (!captchaToken) { setStatus("请先完成人机验证。", true); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/login/", captchaToken });
    setStatus(error ? error.message : "重置邮件已发，请查收邮箱（含垃圾箱）。", !!error);
    if (window.turnstile) turnstile.reset();
  });
  supabase.auth.onAuthStateChange(async (event) => {
    if (event === "PASSWORD_RECOVERY") {
      const pw = prompt("设置新密码（至少 6 位）：");
      if (pw && pw.length >= 6) {
        const { error } = await supabase.auth.updateUser({ password: pw });
        setStatus(error ? error.message : "密码设置成功，以后可用邮箱+密码登录。", !!error);
      }
    }
    renderUser();
  });
  renderUser();
}

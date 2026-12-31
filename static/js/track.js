(async () => {
  try {
    if (location.pathname.startsWith("/admin")) return;
    const cfg = window.BLOG_AUTH_CONFIG || {};
    let ip = "";
    try {
      const r = await fetch("https://lisirui-api.moqingmo.workers.dev/v1/ip");
      const j = await r.json(); ip = j?.data?.ip || "";
    } catch (e) {}
    await fetch(cfg.supabaseUrl + "/rest/v1/page_views", {
      method: "POST",
      headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey,
                 "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ path: location.pathname, ip, ua: navigator.userAgent.slice(0, 500),
                             referrer: document.referrer.slice(0, 500) }),
      keepalive: true,
    });
  } catch (e) {}
})();

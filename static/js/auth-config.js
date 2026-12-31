// Supabase 公开配置。anon/publishable key 本来就是给前端用的公开密钥，
// 真正的权限由数据库 RLS 策略控制；严禁把 service_role key 放到这里。
window.BLOG_AUTH_CONFIG = {
  supabaseUrl: "https://gkqcfiijstohwdbonfhe.supabase.co",
  supabaseAnonKey: "sb_publishable_z6mMQvtPWDmVYuyN2FSXsA_esbdT9wH"
};

// Proteção compartilhada das páginas administrativas do ROBO DE OFERTAS.
(async () => {
  const login = "login.html";
  const allowedEmail = "geesportesrusticorustico@gmail.com";
  const cfg = window.ROBO_SUPABASE_CONFIG || {};
  const goLogin = () => location.replace(login);
  try {
    if (!window.supabase || !cfg.url || !cfg.anonKey) return goLogin();
    const client = window.supabase.createClient(cfg.url, cfg.anonKey);
    const { data, error } = await client.auth.getSession();
    const session = data && data.session;
    if (error || !session || (session.user.email || "").toLowerCase() !== allowedEmail) {
      if (session) await client.auth.signOut();
      return goLogin();
    }
    document.body.classList.add("admin-authorized");
    const header = document.querySelector("header");
    if (header && !document.getElementById("adminLogout")) {
      const button = document.createElement("button");
      button.id = "adminLogout";
      button.type = "button";
      button.className = "btn2";
      button.textContent = "Sair";
      button.addEventListener("click", async () => {
        button.disabled = true;
        await client.auth.signOut();
        goLogin();
      });
      header.appendChild(button);
    }
    client.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") goLogin();
    });
  } catch (_) {
    goLogin();
  }
})();

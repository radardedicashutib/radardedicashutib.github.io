// Proteção compartilhada usando a mesma sessão/token da SHOP VIP legada.
(async () => {
  const login = "login.html";
  const allowedEmail = "geesportesrusticorustico@gmail.com";
  const cfg = window.ROBO_SUPABASE_CONFIG || {};
  const base = (cfg.url || "").replace(/\/+$/, "");
  const goLogin = () => location.replace(login);
  try {
    if (!base || !cfg.anonKey) return goLogin();
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("vip-admin-session") || "{}"); } catch (_) {}
    let token = saved.access_token || sessionStorage.getItem("vip-admin-token");
    let user = null;
    if (token) {
      try {
        const response = await fetch(base + "/auth/v1/user", {
          headers: { apikey: cfg.anonKey, Authorization: "Bearer " + token }
        });
        const candidate = await response.json().catch(() => ({}));
        if (response.ok && (candidate.email || "").toLowerCase() === allowedEmail) user = candidate;
      } catch (_) {}
    }
    if (!user && saved.refresh_token) {
      try {
        const refreshed = await fetch(base + "/auth/v1/token?grant_type=refresh_token", {
          method: "POST",
          headers: { apikey: cfg.anonKey, "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: saved.refresh_token })
        });
        const data = await refreshed.json().catch(() => ({}));
        if (refreshed.ok && data.access_token && (data.user?.email || "").toLowerCase() === allowedEmail) {
          saved = { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: Date.now() + Number(data.expires_in || 3600) * 1000, user: data.user };
          localStorage.setItem("vip-admin-session", JSON.stringify(saved));
          localStorage.setItem("robo-admin-session", JSON.stringify(saved));
          sessionStorage.setItem("vip-admin-token", saved.access_token);
          token = saved.access_token;
          user = data.user;
        }
      } catch (_) {}
    }
    if (!user) {
      localStorage.removeItem("vip-admin-session");
      localStorage.removeItem("robo-admin-session");
      sessionStorage.removeItem("vip-admin-token");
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
        try { await fetch(base + "/auth/v1/logout", { method: "POST", headers: { apikey: cfg.anonKey, Authorization: "Bearer " + token } }); } catch (_) {}
        localStorage.removeItem("vip-admin-session");
        localStorage.removeItem("robo-admin-session");
        sessionStorage.removeItem("vip-admin-token");
        goLogin();
      });
      header.appendChild(button);
    }
  } catch (_) { goLogin(); }
})();

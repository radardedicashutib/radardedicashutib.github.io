// Conexão com o mesmo projeto Supabase utilizado pela antiga plataforma anterior.
// A chave sb_publishable é pública e pode ficar no frontend; nunca use service_role aqui.
// O prefixo /shop-vip preserva o caminho da API utilizado pela aplicação legada.
window.ROBO_SUPABASE_CONFIG = {
  url: "https://dskuazxuqttwwrzaehbo.supabase.co/shop-vip/",
  anonKey: "sb_publishable_NbONw8L4ksk3F1h__6JjqA_D9dYQHaT"
};

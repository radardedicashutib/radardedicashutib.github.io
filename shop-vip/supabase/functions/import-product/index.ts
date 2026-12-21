// Busca metadados públicos de uma página de produto. Não usa credenciais privadas.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const allowedHosts = [
  "shopee.com.br", "www.shopee.com.br", "s.shopee.com.br",
  "mercadolivre.com.br", "www.mercadolivre.com.br", "meli.la",
  "amazon.com.br", "www.amazon.com.br",
];
function allowed(host: string) {
  return allowedHosts.some((h) => host === h || host.endsWith("." + h));
}
function meta(html: string, key: string) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp('<meta[^>]+(?:property|name)=["\\']' + escaped + '["\\'][^>]+content=["\\']([^"\\']*)["\\']', "i"),
    new RegExp('<meta[^>]+content=["\\']([^"\\']*)["\\'][^>]+(?:property|name)=["\\']' + escaped + '["\\']', "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decode(m[1]);
  }
  return null;
}
function decode(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").trim();
}
function jsonLd(html: string) {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const block of blocks) {
    try {
      const parsed = JSON.parse(block[1]);
      const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length) {
        const item = queue.shift();
        if (!item || typeof item !== "object") continue;
        if (Array.isArray(item)) { queue.push(...item); continue; }
        if (item["@graph"]) queue.push(...item["@graph"]);
        const type = item["@type"];
        if ((Array.isArray(type) ? type : [type]).some((v) => String(v).toLowerCase() === "product")) return item;
      }
    } catch { /* ignora JSON-LD inválido */ }
  }
  return null;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Método não permitido." }), { status: 405, headers: cors });
  try {
    const body = await req.json();
    const raw = String(body?.url || "").trim();
    if (!raw || raw.length > 2048) throw new Error("Informe um link válido.");
    let current = new URL(raw);
    if (current.protocol !== "https:" || !allowed(current.hostname)) throw new Error("Apenas links HTTPS da Shopee, Mercado Livre ou Amazon são aceitos.");
    let response: Response | null = null;
    for (let hop = 0; hop < 6; hop++) {
      response = await fetch(current.href, {
        redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; ProductMetadataBot/1.0)", "Accept": "text/html,application/xhtml+xml" },
        signal: AbortSignal.timeout(12000),
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) break;
        current = new URL(location, current);
        if (current.protocol !== "https:" || !allowed(current.hostname)) throw new Error("O link redirecionou para um domínio não permitido.");
        continue;
      }
      break;
    }
    if (!response || !response.ok) throw new Error("A loja não liberou a página do produto (HTTP " + (response?.status || "sem resposta") + ").");
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html")) throw new Error("A página não retornou metadados HTML.");
    const html = (await response.text()).slice(0, 2_000_000);
    const product = jsonLd(html);
    const offers = product?.offers ? (Array.isArray(product.offers) ? product.offers[0] : product.offers) : {};
    const title = meta(html, "og:title") || product?.name || null;
    const image = meta(html, "og:image") || (typeof product?.image === "string" ? product.image : Array.isArray(product?.image) ? product.image[0] : product?.image?.url) || null;
    const description = meta(html, "og:description") || product?.description || null;
    const priceRaw = meta(html, "product:price:amount") || meta(html, "og:price:amount") || offers?.price || offers?.lowPrice || null;
    const price = priceRaw != null && Number.isFinite(Number(String(priceRaw).replace(",", "."))) ? Number(String(priceRaw).replace(",", ".")) : null;
    return new Response(JSON.stringify({
      title: title ? String(title).replace(/\\s+/g, " ").slice(0, 180) : null,
      image_url: image && /^https:\/\//i.test(String(image)) ? String(image) : null,
      description: description ? String(description).replace(/\\s+/g, " ").slice(0, 1000) : null,
      price,
      canonical_url: current.href,
      message: "A loja não disponibilizou todos os dados publicamente. Complete os campos ausentes.",
    }), { status: 200, headers: cors });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Falha ao importar produto." }), { status: 400, headers: cors });
  }
});

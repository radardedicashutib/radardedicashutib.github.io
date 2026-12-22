// Busca metadados públicos de páginas de produto e usa fallback do endpoint público de detalhes da Shopee.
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
function decode(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").trim();
}
function meta(html: string, key: string) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const attrs: Record<string, string> = {};
    for (const m of tag.matchAll(/([a-zA-Z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attrs[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? "");
    }
    if ((attrs.property || attrs.name || "").toLowerCase() === key.toLowerCase() && attrs.content) return attrs.content;
  }
  return null;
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
function shopeeIds(url: URL) {
  const path = url.pathname;
  const match = path.match(/(?:-i\.)?(\d{6,})[./](\d{6,})(?:$|\/)/) ||
    path.match(/\/(\d{6,})\/(\d{6,})(?:$|\/)/);
  if (!match) return null;
  return { shopid: match[1], itemid: match[2] };
}
async function shopeeFallback(url: URL) {
  if (!/(^|\.)shopee\.com\.br$/i.test(url.hostname)) return null;
  const ids = shopeeIds(url);
  if (!ids) return null;
  const api = new URL("https://shopee.com.br/api/v4/item/get");
  api.searchParams.set("itemid", ids.itemid);
  api.searchParams.set("shopid", ids.shopid);
  const res = await fetch(api, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36",
      "Accept": "application/json",
      "Referer": "https://shopee.com.br/",
      "x-api-source": "pc",
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const json = await res.json();
  const item = json?.data?.item || json?.data;
  if (!item || typeof item !== "object") return null;
  const rawPrice = item.price_min ?? item.price ?? null;
  const price = rawPrice != null ? Number(rawPrice) / 100000 : null;
  const imageId = typeof item.image === "string" ? item.image : null;
  return {
    title: item.name ? String(item.name).slice(0, 180) : null,
    image_url: imageId ? "https://down-br.img.susercontent.com/file/" + imageId : null,
    description: item.description ? String(item.description).slice(0, 1000) : null,
    price: price != null && Number.isFinite(price) && price > 0 ? price : null,
  };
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
        headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36", "Accept": "text/html,application/xhtml+xml" },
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
    let title: string | null = null, image: string | null = null, description: string | null = null, price: number | null = null;
    if (response?.ok && (response.headers.get("content-type") || "").includes("text/html")) {
      const html = (await response.text()).slice(0, 2_000_000);
      const product = jsonLd(html);
      const offers = product?.offers ? (Array.isArray(product.offers) ? product.offers[0] : product.offers) : {};
      title = meta(html, "og:title") || product?.name || null;
      image = meta(html, "og:image") || (typeof product?.image === "string" ? product.image : Array.isArray(product?.image) ? product.image[0] : product?.image?.url) || null;
      description = meta(html, "og:description") || product?.description || null;
      const priceRaw = meta(html, "product:price:amount") || meta(html, "og:price:amount") || offers?.price || offers?.lowPrice || null;
      price = priceRaw != null && Number.isFinite(Number(String(priceRaw).replace(",", "."))) ? Number(String(priceRaw).replace(",", ".")) : null;
    }
    if (!title || !image || price == null) {
      const fallback = await shopeeFallback(current).catch(() => null);
      if (fallback) {
        title ||= fallback.title;
        image ||= fallback.image_url;
        description ||= fallback.description;
        price ??= fallback.price;
      }
    }
    // Evita preencher o cadastro com metadados da página inicial da loja.
    const normalizedTitle = String(title || "").replace(/\s+/g, " ").trim();
    const genericTitle = /shopee brasil|^shopee$|ofertas incríveis|melhores preços do mercado|compre em menos de 30 segundos|garantia shopee|^mercado livre$/i
      .test(normalizedTitle);
    const homepage = current.pathname === "/" || /homepage|home-page/i.test(current.pathname);
    const genericImage = /homepage|home-page|mobilemall-live/i.test(String(image || ""));
    const genericDescription = /plataforma de compras on-line shopee|compre em menos de 30 segundos|garantia shopee/i
      .test(String(description || ""));
    if (genericTitle || homepage || genericImage || genericDescription) {
      title = null;
      image = null;
      description = null;
      price = null;
    }
    return new Response(JSON.stringify({
      title: title ? String(title).replace(/\s+/g, " ").slice(0, 180) : null,
      image_url: image && /^https:\/\//i.test(String(image)) ? String(image) : null,
      description: description ? String(description).replace(/\s+/g, " ").slice(0, 1000) : null,
      price,
      canonical_url: current.href,
      message: title || image || price != null
        ? "Dados públicos encontrados. Confira as informações antes de salvar."
        : "O link abriu uma página inicial ou não trouxe dados específicos do produto. Use o link direto da página do produto ou complete os campos manualmente.",
    }), { status: 200, headers: cors });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Falha ao importar produto." }), { status: 400, headers: cors });
  }
});

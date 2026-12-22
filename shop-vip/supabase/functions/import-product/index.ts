// Busca metadados públicos de páginas de produto e usa fallback do endpoint público de detalhes da Shopee.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const allowedHosts = [
  "shopee.com.br", "www.shopee.com.br", "s.shopee.com.br",
  "s.shopee.co", "shopee.co", "shope.ee", "br.shp.ee",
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
  const match = path.match(/\/opaanlp\/(\d{6,})\/(\d+)(?:$|[/?#])/i) ||
    path.match(/(?:-i\.)?(\d{6,})[./](\d{6,})(?:$|\/)/) ||
    path.match(/\/(\d{6,})\/(\d{6,})(?:$|\/)/);
  if (!match) return null;
  return { shopid: match[1], itemid: match[2] };
}
async function shopeeAffiliateLookup(url: URL) {
  if (!/(^|\.)shopee\.com\.br$/i.test(url.hostname)) return null;
  const appId = Deno.env.get("SHOPEE_APP_ID");
  const secret = Deno.env.get("SHOPEE_APP_SECRET");
  if (!appId || !secret) {
    throw new Error("A API oficial da Shopee não está configurada neste projeto Supabase (SHOPEE_APP_ID / SHOPEE_APP_SECRET).");
  }
  let ids: { shopid: string; itemid: string } | null = null;
  const shopQuery = url.searchParams.get("shopid") ?? url.searchParams.get("shopId");
  const itemQuery = url.searchParams.get("itemid") ?? url.searchParams.get("itemId");
  if (shopQuery && itemQuery) ids = { shopid: shopQuery, itemid: itemQuery };
  if (!ids) {
    const patterns = [
      /\/product\/(\d+)\/(\d+)/i,
      /-i\.(\d+)\.(\d+)/i,
      /\/opaanlp\/(\d+)\/(\d+)(?:$|[/?#])/i,
      /\/(\d{6,})\/(\d{6,})(?:$|\/)/,
    ];
    for (const pattern of patterns) {
      const match = url.href.match(pattern);
      if (match) { ids = { shopid: match[1], itemid: match[2] }; break; }
    }
  }
  if (!ids) return null;
  const query = `
    query ProductOffer($shopId: Int64, $itemId: Int64, $listType: Int, $sortType: Int, $page: Int, $limit: Int) {
      productOfferV2(shopId: $shopId, itemId: $itemId, listType: $listType, sortType: $sortType, page: $page, limit: $limit) {
        nodes {
          itemId productName productLink offerLink imageUrl priceMin priceMax
          priceDiscountRate sales ratingStar commissionRate sellerCommissionRate
          shopeeCommissionRate commission shopId shopName shopType
        }
        pageInfo { page limit hasNextPage }
      }
    }`;
  const payload = JSON.stringify({
    query,
    variables: { shopId: ids.shopid, itemId: ids.itemid, listType: 1, sortType: 2, page: 1, limit: 1 },
  });
  const timestamp = Math.floor(Date.now() / 1000);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(appId + timestamp + payload + secret));
  const signature = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  const response = await fetch("https://open-api.affiliate.shopee.com.br/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "Authorization": `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`,
    },
    body: payload,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("A API oficial da Shopee respondeu com HTTP " + response.status + ".");
  const result = await response.json();
  if (result.errors?.length) throw new Error("A API oficial da Shopee rejeitou a consulta: " + String(result.errors[0]?.message || "erro GraphQL").slice(0, 240));
  const nodes = result.data?.productOfferV2?.nodes;
  if (!Array.isArray(nodes) || !nodes.length) return null;
  const item = nodes[0];
  const priceRaw = item.priceMin ?? item.priceMax ?? null;
  const price = priceRaw != null ? Number(priceRaw) : null;
  return {
    title: item.productName ? String(item.productName).slice(0, 180) : null,
    image_url: item.imageUrl && String(item.imageUrl).startsWith("https://") ? String(item.imageUrl) : null,
    description: null,
    price: price != null && Number.isFinite(price) && price > 0 ? price : null,
    affiliate_url: item.offerLink && String(item.offerLink).startsWith("https://") ? String(item.offerLink) : null,
    product_url: item.productLink && String(item.productLink).startsWith("https://") ? String(item.productLink) : null,
    source: "Shopee Affiliate API",
  };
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
    const sharedText = String(body?.shared_text || "").slice(0, 2000);
    if (!raw || raw.length > 2048) throw new Error("Informe um link válido.");
    const sharedTitle = sharedText
      .split(/https?:\/\//i)[0]
      .replace(/^\s*(?:confira|olha(?:\s+s[oó])?|veja)\s+/i, "")
      .replace(/\s+por\s+R\$\s*[0-9.]+(?:,[0-9]{2})?.*$/i, "")
      .replace(/\s+encontre\s+(?:na\s+shopee|no\s+mercado\s+livre).*$/i, "")
      .replace(/!+\s*$/, "").trim();
    const priceMatch = sharedText.match(/R\$\s*([0-9.]+(?:,[0-9]{2})?)/i);
    const sharedPrice = priceMatch ? Number(priceMatch[1].replace(/\./g, "").replace(",", ".")) : null;
    let current = new URL(raw);
    if (current.protocol !== "https:" || !allowed(current.hostname)) throw new Error("Apenas links HTTPS da Shopee, Mercado Livre ou Amazon são aceitos.");
    let response: Response | null = null;
    let redirectIssue: string | null = null;
    // Resolve links curtos manualmente e valida cada redirecionamento.
    try {
      for (let hop = 0; hop < 8; hop++) {
        const nextResponse = await fetch(current.href, {
          method: "GET", redirect: "manual",
          headers: {
            "User-Agent": "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/json",
          },
          signal: AbortSignal.timeout(10000),
        });
        if ([301, 302, 303, 307, 308].includes(nextResponse.status)) {
          const location = nextResponse.headers.get("location");
          if (!location) { response = nextResponse; break; }
          const target = new URL(location, current);
          if (target.protocol !== "https:" || !allowed(target.hostname)) throw new Error("O link curto redirecionou para um domínio não permitido.");
          current = target;
          continue;
        }
        response = nextResponse;
        break;
      }
    } catch (error) {
      redirectIssue = error instanceof Error ? error.message : "Não foi possível resolver o link curto.";
    }
    const titleFromShare = sharedTitle.length >= 4 && sharedTitle.length <= 180 ? sharedTitle : null;
    const priceFromShare = sharedPrice != null && Number.isFinite(sharedPrice) && sharedPrice > 0 ? sharedPrice : null;
    let title: string | null = titleFromShare;
    let image: string | null = null, description: string | null = null;
    let price: number | null = priceFromShare;
    let affiliateUrl: string | null = null;
    let productUrl: string | null = null;
    let source = "public_metadata";
    let apiIssue: string | null = null;
    if (/(^|\.)shopee\.com\.br$/i.test(current.hostname) &&
        Deno.env.get("SHOPEE_APP_ID") && Deno.env.get("SHOPEE_APP_SECRET")) {
      try {
        const official = await shopeeAffiliateLookup(current);
        if (official) {
          title = titleFromShare || official.title;
          image = official.image_url;
          description = official.description;
          price = priceFromShare ?? official.price;
          affiliateUrl = official.affiliate_url;
          productUrl = official.product_url;
          source = official.source;
        }
      } catch (error) {
        apiIssue = error instanceof Error ? error.message : "Falha na API oficial da Shopee.";
      }
    } else if (/(^|\.)shopee\.com\.br$/i.test(current.hostname)) {
      apiIssue = "Credenciais da API oficial não configuradas nesta função Supabase.";
    }
    if (!image && response?.ok && (response.headers.get("content-type") || "").includes("text/html")) {
      const html = (await response.text()).slice(0, 2_000_000);
      const product = jsonLd(html);
      const offers = product?.offers ? (Array.isArray(product.offers) ? product.offers[0] : product.offers) : {};
      title ||= meta(html, "og:title") || product?.name || null;
      image ||= meta(html, "og:image") || (typeof product?.image === "string" ? product.image : Array.isArray(product?.image) ? product.image[0] : product?.image?.url) || null;
      description ||= meta(html, "og:description") || product?.description || null;
      const priceRaw = meta(html, "product:price:amount") || meta(html, "og:price:amount") || offers?.price || offers?.lowPrice || null;
      if (price == null && priceRaw != null && Number.isFinite(Number(String(priceRaw).replace(",", ".")))) {
        price = Number(String(priceRaw).replace(",", "."));
      }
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
    if (genericTitle && !titleFromShare) title = null;
    if (genericImage || homepage) image = null;
    if (genericDescription) description = null;
    if (homepage && !priceFromShare) price = null;
    return new Response(JSON.stringify({
      title: title ? String(title).replace(/\s+/g, " ").slice(0, 180) : null,
      image_url: image && /^https:\/\//i.test(String(image)) ? String(image) : null,
      description: description ? String(description).replace(/\s+/g, " ").slice(0, 1000) : null,
      price,
      canonical_url: productUrl || current.href,
      affiliate_url: affiliateUrl,
      source,
      message: title || image || price != null
        ? "Dados públicos encontrados. Confira as informações antes de salvar."
        : "O link abriu uma página inicial ou não trouxe dados específicos do produto. Use o link direto da página do produto ou complete os campos manualmente.",
      diagnostic: {
        source,
        redirect_issue: redirectIssue,
        api_issue: apiIssue,
        resolved_host: current.hostname,
        product_ids_found: Boolean(shopeeIds(current)),
      }
    }), { status: 200, headers: cors });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Falha ao importar produto." }), { status: 400, headers: cors });
  }
});

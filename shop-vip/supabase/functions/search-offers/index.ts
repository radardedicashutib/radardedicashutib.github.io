const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const query = `
  query ProductOffer($keyword: String, $listType: Int, $sortType: Int, $page: Int, $limit: Int) {
    productOfferV2(keyword: $keyword, listType: $listType, sortType: $sortType, page: $page, limit: $limit) {
      nodes {
        itemId productName productLink offerLink imageUrl
        priceMin priceMax priceDiscountRate sales ratingStar
        commissionRate sellerCommissionRate shopeeCommissionRate commission
        shopId shopName
      }
      pageInfo { page limit hasNextPage }
    }
  }`;

function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-zA-Z0-9 ]/g, " ").replace(/\\s+/g, " ").trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers:cors});
  if (req.method !== "POST") return new Response(JSON.stringify({error:"Método não permitido."}),{status:405,headers:cors});

  try {
    const body = await req.json();
    const keyword = String(body?.keyword || "").trim();
    if (keyword.length < 2 || keyword.length > 100) throw new Error("Digite uma busca entre 2 e 100 caracteres.");

    const appId = Deno.env.get("SHOPEE_APP_ID");
    const secret = Deno.env.get("SHOPEE_APP_SECRET");
    if (!appId || !secret) throw new Error("Credenciais da API de afiliados não configuradas no Supabase (SHOPEE_APP_ID / SHOPEE_APP_SECRET).");

    // A Shopee pode não retornar resultados para expressões longas. Tentamos primeiro
    // a frase completa e, somente se vier vazia, termos mais específicos da mesma busca.
    const normalized = normalizeText(keyword);
    const terms = [keyword];
    if (normalized && normalized.toLowerCase() !== keyword.toLowerCase()) terms.push(normalized);
    const words = normalized.split(" ").filter((word) => word.length >= 4);
    if (words.length > 1) terms.push(...words.slice(-2));
    const uniqueTerms = [...new Set(terms)].slice(0, 3);

    const requestShopee = async (term: string, listType: number, sortType: number) => {
      const payload = JSON.stringify({
        query,
        variables: {keyword:term,listType,sortType,page:1,limit:30}
      });
      const timestamp = Math.floor(Date.now()/1000);
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(appId + timestamp + payload + secret)
      );
      const signature = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
      const response = await fetch("https://open-api.affiliate.shopee.com.br/graphql", {
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          "Accept":"application/json",
          "Authorization":`SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`
        },
        body:payload,
        signal:AbortSignal.timeout(10000)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error("A Shopee respondeu com HTTP " + response.status + ".");
      if (result.errors?.length) {
        throw new Error(String(result.errors[0]?.message || "Erro na consulta Shopee").slice(0,250));
      }
      const nodes = result.data?.productOfferV2?.nodes;
      if (!Array.isArray(nodes)) throw new Error("Resposta da Shopee em formato inesperado.");
      return nodes;
    };

    let rawOffers: any[] = [];
    let usedKeyword = keyword;
    let lastError: unknown = null;
    const attempts: Array<{term:string;listType:number;sortType:number}> = [];
    for (const term of uniqueTerms) {
      for (const config of [{listType:0,sortType:1},{listType:1,sortType:5}]) {
        attempts.push({term,...config});
        try {
          const nodes = await requestShopee(term, config.listType, config.sortType);
          if (nodes.length) {
            rawOffers = nodes;
            usedKeyword = term;
            break;
          }
        } catch (error) {
          lastError = error;
        }
      }
      if (rawOffers.length) break;
    }
    if (!rawOffers.length && lastError) {
      throw new Error(lastError instanceof Error ? lastError.message : "Falha ao consultar o catálogo da Shopee.");
    }

    const seen = new Set<string>();
    const products = rawOffers.map((p:any) => ({
      item_id: String(p.itemId || ""),
      title: p.productName || "",
      image_url: p.imageUrl || "",
      price: Number(p.priceMin ?? p.priceMax) || null,
      product_url: p.productLink || "",
      affiliate_url: p.offerLink || "",
      commission_rate: Number(p.commissionRate ?? p.shopeeCommissionRate) || null,
      commission_value: Number(p.commission) || null,
      discount_rate: Number(p.priceDiscountRate) || null,
      sales: Number(p.sales) || null,
      rating: Number(p.ratingStar) || null,
      shop_name: p.shopName || ""
    })).filter((p:any) => {
      const key = p.item_id || p.product_url || p.affiliate_url;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return Boolean(p.title && p.product_url && p.affiliate_url);
    });

    return new Response(JSON.stringify({
      success:true,
      products,
      searched_keyword:keyword,
      matched_keyword:usedKeyword,
      fallback_used:usedKeyword !== keyword,
      attempts:attempts.length
    }),{headers:cors});
  } catch(error) {
    return new Response(JSON.stringify({
      error:error instanceof Error?error.message:"Falha ao pesquisar ofertas."
    }),{status:400,headers:cors});
  }
});
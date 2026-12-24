const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers:cors});
  if (req.method !== "POST") return new Response(JSON.stringify({error:"Método não permitido."}),{status:405,headers:cors});
  try {
    const body = await req.json();
    const keyword = String(body?.keyword || "").trim();
    if (keyword.length < 2 || keyword.length > 100) throw new Error("Digite uma busca entre 2 e 100 caracteres.");
    const appId = Deno.env.get("SHOPEE_APP_ID");
    const secret = Deno.env.get("SHOPEE_APP_SECRET");
    if (!appId || !secret) throw new Error("Credenciais da API de afiliados não configuradas.");
    const query = `
      query ProductOffer($keyword: String, $listType: Int, $sortType: Int, $page: Int, $limit: Int) {
        productOfferV2(keyword: $keyword, listType: $listType, sortType: $sortType, page: $page, limit: $limit) {
          nodes { itemId productName productLink offerLink imageUrl priceMin priceMax priceDiscountRate sales ratingStar commissionRate sellerCommissionRate shopeeCommissionRate commission shopId shopName }
          pageInfo { page limit hasNextPage }
        }
      }`;
    const payload = JSON.stringify({query,variables:{keyword,listType:0,sortType:1,page:1,limit:20}});
    const timestamp = Math.floor(Date.now()/1000);
    const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(appId+timestamp+payload+secret));
    const signature = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
    const response = await fetch("https://open-api.affiliate.shopee.com.br/graphql",{
      method:"POST",
      headers:{"Content-Type":"application/json","Accept":"application/json","Authorization":`SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`},
      body:payload,signal:AbortSignal.timeout(20000)
    });
    if(!response.ok) throw new Error("A Shopee respondeu com HTTP "+response.status+".");
    const result = await response.json();
    if(result.errors?.length) throw new Error(String(result.errors[0]?.message||"Erro na consulta Shopee").slice(0,250));
    const offer=result.data?.productOfferV2;
    if(!offer || !Array.isArray(offer.nodes)) throw new Error("Resposta da Shopee em formato inesperado.");
    const products=offer.nodes.map((p:any)=>({
      title:p.productName||"",
      image_url:p.imageUrl||"",
      price:Number(p.priceMin??p.priceMax)||null,
      product_url:p.productLink||"",
      affiliate_url:p.offerLink||"",
      commission_rate:Number(p.commissionRate??p.shopeeCommissionRate)||null,
      commission_value:Number(p.commission)||null,
      discount_rate:Number(p.priceDiscountRate)||null,
      sales:Number(p.sales)||null,
      rating:Number(p.ratingStar)||null
    }));
    return new Response(JSON.stringify({success:true,products}),{headers:cors});
  } catch(error) {
    return new Response(JSON.stringify({error:error instanceof Error?error.message:"Falha ao pesquisar ofertas."}),{status:400,headers:cors});
  }
});
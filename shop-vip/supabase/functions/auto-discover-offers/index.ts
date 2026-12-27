import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-robo-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const query = `query ProductOffer($keyword: String, $listType: Int, $sortType: Int, $page: Int, $limit: Int) {
  productOfferV2(keyword: $keyword, listType: $listType, sortType: $sortType, page: $page, limit: $limit) {
    nodes { itemId productName productLink offerLink imageUrl priceMin priceMax commission }
  }
}`;

const searches = [
  ["eletronicos", "fone bluetooth"], ["eletronicos", "mouse teclado gamer"],
  ["aparelhos-celulares", "acessorios celular"], ["caixas-de-som", "caixa de som bluetooth"],
  ["relogios", "smartwatch"], ["casa", "organizador cozinha"],
  ["casa", "utilidades domesticas"], ["moda-feminina", "moda feminina"],
  ["moda-masculina", "moda masculina"], ["sandalias-e-tenis", "tenis casual"],
  ["infantil", "brinquedos infantil"], ["pet", "acessorios cachorro gato"],
  ["tudo-para-seu-carro", "acessorios automotivos"],
];

async function fingerprint(itemId: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("shopee:" + itemId));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-zA-Z0-9 ]/g, " ").replace(/\\s+/g, " ").trim();
}

async function searchShopee(keyword: string, appId: string, appSecret: string) {
  const normalized = normalizeText(keyword);
  const words = normalized.split(" ").filter(word => word.length >= 4);
  const fallbackTerm = normalized.toLowerCase() !== keyword.toLowerCase()
    ? normalized
    : words.length > 1 ? words.slice(-2).join(" ") : "";
  const attempts = [
    { term: keyword, listType: 0, sortType: 1 },
    { term: keyword, listType: 1, sortType: 5 },
    ...(fallbackTerm ? [{ term: fallbackTerm, listType: 0, sortType: 1 }] : []),
  ];
  let lastError: unknown = null;
  for (const attempt of attempts) {
    const body = JSON.stringify({ query, variables: {
      keyword: attempt.term, listType: attempt.listType,
      sortType: attempt.sortType, page: 1, limit: 30,
    } });
    const timestamp = Math.floor(Date.now() / 1000);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(appId + timestamp + body + appSecret));
    const signature = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
    try {
      const response = await fetch("https://open-api.affiliate.shopee.com.br/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json",
          "Authorization": `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}` },
        body, signal: AbortSignal.timeout(6000),
      });
      const responseText = await response.text();
      let result: any = {};
      try { result = responseText ? JSON.parse(responseText) : {}; } catch {
        throw new Error("Shopee HTTP " + response.status + ": resposta não JSON: " + responseText.slice(0, 180));
      }
      if (!response.ok || result.errors?.length) {
        const apiMessage = result.errors?.map((item: any) => {
          const code = item?.extensions?.code ?? item?.extensions?.errorCode ?? "sem código";
          const detail = item?.extensions?.message || item?.message || item;
          return "[" + code + "] " + String(detail);
        }).join(" | ");
        throw new Error("Shopee HTTP " + response.status + ": " + String(apiMessage || result.message || responseText || "resposta sem detalhes").slice(0, 220));
      }
      const nodes = result.data?.productOfferV2?.nodes;
      if (!Array.isArray(nodes)) throw new Error("Shopee HTTP " + response.status + ": productOfferV2.nodes inválido.");
      if (nodes.length) return nodes;
    } catch (error) { lastError = error; }
  }
  if (lastError) throw lastError;
  return [];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Método não permitido." }), { status: 405, headers: cors });

  const expected = Deno.env.get("AUTO_DISCOVERY_SECRET");
  if (!expected || req.headers.get("x-robo-secret") !== expected)
    return new Response(JSON.stringify({ error: "Não autorizado." }), { status: 401, headers: cors });

  const appId = Deno.env.get("SHOPEE_APP_ID");
  const appSecret = Deno.env.get("SHOPEE_APP_SECRET");
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!appId || !appSecret || !url || !serviceKey)
    return new Response(JSON.stringify({ error: "Credenciais necessárias não configuradas no Supabase." }), { status: 500, headers: cors });

  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const run = await db.from("robot_runs").insert({ robot_key: "garimpador_vip", status: "running", started_at: new Date().toISOString() }).select("id").single();
  if (run.error || !run.data?.id) return new Response(JSON.stringify({ error: "Falha ao registrar execução." }), { status: 500, headers: cors });

  let inserted = 0, duplicates = 0, skipped = 0, errors = 0, searchWarnings = 0;
  let attemptedSearches = 0, emptySearches = 0, missingCategories = 0;
  const messages: string[] = [];
  try {
    const { data: categories, error: categoryError } = await db.from("offer_categories").select("id,slug").eq("active", true);
    if (categoryError) throw categoryError;
    const categoryIds = new Map((categories || []).map((c: any) => [c.slug, c.id]));

    // Busca concorrente limitada; gravação em lotes para evitar centenas
    // de consultas/inserções individuais e encerrar dentro do limite da Edge Function.
    const concurrency = 6;
    const candidates: any[] = [];
    for (let offset = 0; offset < searches.length; offset += concurrency) {
      const batch = searches.slice(offset, offset + concurrency);
      const results = await Promise.all(batch.map(async ([slug, keyword]) => {
        const categoryId = categoryIds.get(slug);
        if (!categoryId) return { keyword, categoryId: null, offers: [], error: "categoria " + slug + " ausente ou inativa." };
        try {
          const offers = await searchShopee(keyword, appId, appSecret);
          return { keyword, categoryId, offers, error: null };
        } catch (e) {
          return { keyword, categoryId, offers: [], error: String((e as Error)?.message || e).slice(0, 220) };
        }
      }));
      for (const result of results) {
        if (!result.categoryId) {
          skipped++; missingCategories++;
          messages.push(result.keyword + ": " + result.error);
          continue;
        }
        attemptedSearches++;
        if (result.error) {
          searchWarnings++; messages.push(result.keyword + ": " + result.error);
          continue;
        }
        if (!result.offers.length) emptySearches++;
        for (const p of result.offers) {
          const itemId = String(p.itemId || "");
          const title = String(p.productName || "").trim();
          const sourceUrl = String(p.productLink || "").trim();
          const affiliateUrl = String(p.offerLink || "").trim();
          const rawPrice = Number(p.priceMin ?? p.priceMax);
          if (!itemId || title.length < 4 || !sourceUrl.startsWith("https://") ||
              !affiliateUrl.startsWith("https://") || !Number.isFinite(rawPrice) || rawPrice <= 0) {
            skipped++; continue;
          }
          const commission = Number(p.commission);
          candidates.push({
            category_id: result.categoryId, title: title.slice(0, 180),
            image_url: String(p.imageUrl || "").startsWith("https://") ? String(p.imageUrl) : null,
            source_url: sourceUrl, affiliate_url: affiliateUrl, source_platform: "shopee",
            current_price: rawPrice,
            commission_estimated: Number.isFinite(commission) && commission > 0 ? commission : null,
            content_fingerprint: await fingerprint(itemId), status: "draft",
          });
        }
      }
    }

    // Remove duplicados dentro do próprio lote e contra o que já está na Central.
    const uniqueCandidates = Array.from(
      new Map(candidates.map(row => [row.content_fingerprint, row])).values()
    );
    duplicates += candidates.length - uniqueCandidates.length;
    const fingerprints = uniqueCandidates.map(row => row.content_fingerprint);
    const existingFingerprints = new Set<string>();
    for (let offset = 0; offset < fingerprints.length; offset += 100) {
      const chunk = fingerprints.slice(offset, offset + 100);
      if (!chunk.length) continue;
      const { data, error } = await db.from("products").select("content_fingerprint")
        .in("content_fingerprint", chunk);
      if (error) throw new Error("Falha ao consultar duplicados: " + error.message);
      for (const row of data || []) existingFingerprints.add(row.content_fingerprint);
    }
    const rowsToInsert = uniqueCandidates.filter(row => {
      if (existingFingerprints.has(row.content_fingerprint)) {
        duplicates++;
        return false;
      }
      return true;
    });
    for (let offset = 0; offset < rowsToInsert.length; offset += 40) {
      const chunk = rowsToInsert.slice(offset, offset + 40);
      const { error } = await db.from("products").insert(chunk);
      if (error) {
        // Isola registros problemáticos para não descartar todo o lote.
        for (const row of chunk) {
          const { error: singleError } = await db.from("products").insert(row);
          if (singleError) {
            errors++;
            messages.push(String(row.title).slice(0, 60) + ": " + singleError.message.slice(0, 120));
          } else inserted++;
        }
      } else inserted += chunk.length;
    }
    const totalSearches = searches.length;
    const status = attemptedSearches === 0 || errors === attemptedSearches
      ? "failed"
      : "completed";
    const summary = [
      "buscas=" + attemptedSearches + "/" + totalSearches,
      "categorias_ausentes=" + missingCategories,
      "buscas_sem_resultado=" + emptySearches,
      "novos=" + inserted,
      "duplicados=" + duplicates,
      "ignorados=" + skipped,
      "erros_gravacao=" + errors,
      "avisos_busca=" + searchWarnings,
      ...messages.slice(0, 6),
    ].join(" | ");
    const { error: updateError } = await db.from("robot_runs").update({
      status,
      finished_at: new Date().toISOString(), items_processed: inserted,
      error_summary: summary.slice(0, 500),
    }).eq("id", run.data.id);
    if (updateError) throw updateError;
    await db.from("activity_logs").insert({
      actor_type: "robot", event_key: "offers.auto_discovery_completed",
      entity_type: "robot_run", entity_id: run.data.id,
      details: {
        attempted_searches: attemptedSearches, total_searches: totalSearches,
        missing_categories: missingCategories, empty_searches: emptySearches,
        inserted, duplicates, skipped, errors, messages,
        whatsapp_sent: false,
      },
    });
    return new Response(JSON.stringify({
      success: status === "completed" && missingCategories === 0 && errors === 0,
      runId: run.data.id,
      status,
      summary,
      attemptedSearches,
      totalSearches,
      missingCategories,
      emptySearches,
      inserted,
      duplicates,
      skipped,
      errors,
      searchWarnings,
      messages,
      whatsappSent: false,
      publicationTriggered: false,
    }), { headers: cors });
  } catch (e) {
    await db.from("robot_runs").update({
      status: "failed", finished_at: new Date().toISOString(),
      error_summary: String((e as Error)?.message || e).slice(0, 500),
    }).eq("id", run.data.id);
    return new Response(JSON.stringify({ error: String((e as Error)?.message || e) }), { status: 500, headers: cors });
  }
});

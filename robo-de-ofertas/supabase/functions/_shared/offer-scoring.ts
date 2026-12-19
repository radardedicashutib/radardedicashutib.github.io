export type OfferInput = {
  title?: string | null;
  productUrl?: string | null;
  currency?: string | null;
  price?: number | null;
  sellerName?: string | null;
  sourceItemId?: string | null;
  sourcePlatform?: string | null;
  sourceRating?: number | null; // 0..5, only when supplied by trusted source
  referencePrice?: number | null; // verified comparable price in same currency
  estimatedCommission?: number | null; // never treated as confirmed
  categoryConfidence?: number | null; // 0..1
};

export type ScoreResult = {
  score: number;
  band: "high" | "medium" | "low" | "insufficient_data";
  publishReady: false;
  components: {
    completeness: number;
    sourceQuality: number;
    priceAttractiveness: number;
    commissionSignal: number;
    categoryFit: number;
  };
  reasons: string[];
  missing: string[];
};

/**
 * Explainable triage score, not a sales prediction.
 * Maximum weights: completeness 25, source quality 20,
 * price attractiveness 20, commission signal 20, category fit 15.
 * Missing evidence earns zero; no values are fabricated.
 * This function never authorizes publication.
 */
export function scoreOffer(input: OfferInput): ScoreResult {
  const reasons: string[] = [];
  const missing: string[] = [];
  const components = {
    completeness: 0,
    sourceQuality: 0,
    priceAttractiveness: 0,
    commissionSignal: 0,
    categoryFit: 0,
  };

  const hasTitle = Boolean(input.title?.trim());
  const validUrl = isSafeHttpsUrl(input.productUrl);
  const validPrice = finitePositive(input.price);
  const hasOrigin = Boolean(input.sourcePlatform?.trim());
  const hasIdentity = Boolean(input.sourceItemId?.trim());

  if (hasTitle) components.completeness += 8;
  else missing.push("title");
  if (validUrl) components.completeness += 9;
  else missing.push("valid_https_product_url");
  if (validPrice && input.currency?.trim()) components.completeness += 8;
  else missing.push("price_and_currency");

  if (hasOrigin) components.sourceQuality += 5;
  else missing.push("source_platform");
  if (hasIdentity) components.sourceQuality += 5;
  else missing.push("source_item_id");
  if (typeof input.sourceRating === "number" && input.sourceRating >= 0 && input.sourceRating <= 5) {
    components.sourceQuality += Math.round((input.sourceRating / 5) * 10);
    reasons.push("Avaliação fornecida pela fonte considerada.");
  } else {
    missing.push("trusted_source_rating");
  }

  if (validPrice && finitePositive(input.referencePrice) && input.referencePrice! > input.price!) {
    const discount = (input.referencePrice! - input.price!) / input.referencePrice!;
    components.priceAttractiveness = Math.min(20, Math.round(Math.min(discount, 0.5) / 0.5 * 20));
    reasons.push("Comparação de preço calculada com referência informada.");
  } else {
    missing.push("verified_comparable_reference_price");
  }

  if (finitePositive(input.estimatedCommission)) {
    components.commissionSignal = 20;
    reasons.push("Comissão estimada informada; confirmar na plataforma antes de divulgar.");
  } else {
    missing.push("official_commission_value");
  }

  if (typeof input.categoryConfidence === "number" &&
      input.categoryConfidence >= 0 && input.categoryConfidence <= 1) {
    components.categoryFit = Math.round(input.categoryConfidence * 15);
    reasons.push("Confiança de categoria considerada.");
  } else {
    missing.push("category_confidence");
  }

  const score = Object.values(components).reduce((sum, value) => sum + value, 0);
  const evidenceCount = Object.values(components).filter(value => value > 0).length;
  const band = evidenceCount < 2 ? "insufficient_data"
    : score >= 75 ? "high"
    : score >= 45 ? "medium" : "low";

  if (!validUrl) reasons.push("Link não validado: não encaminhar para publicação.");
  reasons.push("Pontuação serve para triagem; aprovação e publicação exigem controles separados.");

  return { score, band, publishReady: false, components, reasons, missing };
}

function finitePositive(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isSafeHttpsUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

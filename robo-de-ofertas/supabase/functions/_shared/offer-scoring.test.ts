import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { scoreOffer } from "./offer-scoring.ts";

Deno.test("missing evidence never creates a high score", () => {
  const result = scoreOffer({ title: "Produto" });
  assert(result.score < 45);
  assertEquals(result.band, "insufficient_data");
  assertEquals(result.publishReady, false);
});

Deno.test("complete evidence is scored transparently but is not publish authorization", () => {
  const result = scoreOffer({
    title: "Produto de teste",
    productUrl: "https://loja.example/produto",
    currency: "BRL",
    price: 50,
    sourcePlatform: "partner_api",
    sourceItemId: "SKU-123",
    sourceRating: 4.5,
    referencePrice: 100,
    estimatedCommission: 12,
    categoryConfidence: 1,
  });
  assertEquals(result.score, 94);
  assertEquals(result.band, "high");
  assertEquals(result.publishReady, false);
  assert(result.reasons.some(reason => reason.includes("estimada")));
});

Deno.test("non-HTTPS or malformed links receive no completeness URL points", () => {
  const result = scoreOffer({
    title: "Produto",
    productUrl: "http://loja.example/item",
    price: 20,
    currency: "BRL",
  });
  assertEquals(result.components.completeness, 16);
  assert(result.reasons.some(reason => reason.includes("não validado")));
});

Deno.test("commission is not inferred when absent", () => {
  const result = scoreOffer({ estimatedCommission: null });
  assertEquals(result.components.commissionSignal, 0);
  assert(result.missing.includes("official_commission_value"));
});

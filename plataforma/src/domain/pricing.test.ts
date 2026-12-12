import { describe, expect, it } from "vitest";

import { owned, priceCart } from "./pricing";

describe("priceCart", () => {
  it("cobra la base sola", () => {
    expect(priceCart(["base"], false, [])).toEqual({
      ok: true,
      items: ["base"],
      totalCents: 1_999_000,
    });
  });

  it("no deja comprar extras sin la base", () => {
    const r = priceCart(["fotos"], false, []);
    expect(r.ok).toBe(false);
  });

  it("deja comprar base y extras juntos", () => {
    const r = priceCart(["base", "fotos"], false, []);
    expect(r).toMatchObject({ ok: true, items: ["base", "fotos"], totalCents: 4_498_000 });
  });

  it("no cobra dos veces lo que ya tiene", () => {
    expect(priceCart(["base"], true, [])).toMatchObject({ ok: false });
    expect(priceCart(["fotos", "checkin"], true, ["fotos"])).toMatchObject({
      ok: true,
      items: ["checkin"],
    });
  });

  it("el combo absorbe lo que incluye", () => {
    expect(priceCart(["base", "combo", "fotos"], false, [])).toMatchObject({
      ok: true,
      items: ["combo"],
      totalCents: 4_499_000,
    });
  });

  it("el cartel necesita fotos en vivo", () => {
    expect(priceCart(["cartel"], true, [])).toMatchObject({ ok: false });
    expect(priceCart(["cartel"], true, ["combo"])).toMatchObject({ ok: false });
    expect(priceCart(["fotos_1a"], false, ["combo"])).toMatchObject({ ok: false });
  });

  it("rechaza productos desconocidos", () => {
    expect(priceCart(["gratis"], false, [])).toMatchObject({ ok: false });
  });
});

describe("owned", () => {
  it("expande el combo", () => {
    const have = owned(false, ["combo"]);
    expect([...have].sort()).toEqual(["base", "cartel", "checkin", "combo", "fotos", "fotos_1a"]);
  });
});

describe("productos que todavía no se venden", () => {
  it("no deja pagar los recordatorios", () => {
    expect(priceCart(["recordatorios"], true, [])).toMatchObject({ ok: false });
  });
});

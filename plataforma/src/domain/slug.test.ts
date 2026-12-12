import { describe, expect, it } from "vitest";

import { isValidSlug, slugBase } from "./slug";

describe("slugBase", () => {
  it("saca tildes y símbolos", () => {
    expect(slugBase("Sofía & Martín")).toBe("sofia-y-martin");
    expect(slugBase("  Los XV de Ámbar!! ")).toBe("los-xv-de-ambar");
  });
  it("nunca queda vacío", () => {
    expect(slugBase("¡¡¡")).toBe("invitacion");
  });
});

describe("isValidSlug", () => {
  it("acepta lo que genera y rechaza lo raro", () => {
    expect(isValidSlug("sofia-y-martin-k7m2")).toBe(true);
    expect(isValidSlug("../etc")).toBe(false);
    expect(isValidSlug("-a")).toBe(false);
  });
});

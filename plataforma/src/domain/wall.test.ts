import { describe, expect, it } from "vitest";

import { pickNext, recentWindow } from "./wall";

const p = (id: string, shownCount: number, minute: number) => ({
  id,
  shownCount,
  createdAt: new Date(Date.UTC(2026, 11, 20, 22, minute)),
});

describe("pickNext", () => {
  it("sin fotos no devuelve nada", () => {
    expect(pickNext([], [])).toBeNull();
  });

  it("da prioridad a las que no se mostraron, la más vieja primero", () => {
    const photos = [p("a", 3, 0), p("b", 0, 5), p("c", 0, 2), p("d", 1, 1)];
    expect(pickNext(photos, [])?.id).toBe("c");
  });

  it("una foto nueva le gana a todas las ya vistas", () => {
    const photos = [p("a", 5, 0), p("b", 4, 1), p("nueva", 0, 9)];
    expect(pickNext(photos, ["a", "b"])?.id).toBe("nueva");
  });

  it("con todas vistas elige al azar evitando las recientes", () => {
    const photos = [p("a", 1, 0), p("b", 1, 1), p("c", 1, 2), p("d", 1, 3)];
    // ventana de 2: evita c y d
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const got = pickNext(photos, ["a", "c", "d"], () => r)?.id;
      expect(["a", "b"]).toContain(got);
    }
  });

  it("si todas son recientes igual muestra alguna", () => {
    const photos = [p("a", 2, 0)];
    expect(pickNext(photos, ["a"])?.id).toBe("a");
  });

  it("recorre todas antes de repetir cuando van llegando", () => {
    const photos = [p("a", 0, 0), p("b", 0, 1), p("c", 0, 2)];
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      const next = pickNext(photos, seen)!;
      seen.push(next.id);
      next.shownCount++;
    }
    expect(seen).toEqual(["a", "b", "c"]);
  });
});

describe("recentWindow", () => {
  it("crece con la cantidad de fotos hasta 12", () => {
    expect(recentWindow(1)).toBe(0);
    expect(recentWindow(6)).toBe(3);
    expect(recentWindow(100)).toBe(12);
  });
});

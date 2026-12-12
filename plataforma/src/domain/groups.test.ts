import { describe, expect, it } from "vitest";

import { parseGroups, rsvpTotals } from "./groups";

describe("parseGroups", () => {
  it("lee nombre, lugares, integrantes y teléfono", () => {
    expect(parseGroups("Familia Pérez; 4; Jorge, Ana; 11 2345 6789\nTío Carlos\n\nLos Gómez; 3")).toEqual([
      { name: "Familia Pérez", seats: 4, members: "Jorge, Ana", phone: "11 2345 6789" },
      { name: "Tío Carlos", seats: 1, members: "", phone: "" },
      { name: "Los Gómez", seats: 3, members: "", phone: "" },
    ]);
  });
  it("sin lugares usa la cantidad de integrantes y nunca pasa de 20", () => {
    expect(parseGroups("Primos; Juan, Pedro, Luis")[0]).toMatchObject({ seats: 3, members: "Juan, Pedro, Luis" });
    expect(parseGroups("Club; 99")[0]).toMatchObject({ seats: 20 });
  });
});

describe("rsvpTotals", () => {
  it("cuenta quién va y qué grupos faltan", () => {
    const t = rsvpTotals(
      [{ id: "a", seats: 4 }, { id: "b", seats: 2 }],
      [
        { groupId: "a", going: 3, seats: 4, people: [{ va: true }, { va: true }, { va: true }, { va: false }] },
        { groupId: null, going: 1, seats: 1, people: [{ va: true }] },
      ],
    );
    expect(t).toEqual({ going: 4, notGoing: 1, invitedSeats: 6, pendingGroups: 1, answers: 2 });
  });
});

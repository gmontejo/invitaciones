/** "Familia Pérez; 4; Jorge, Ana; 11 2345 6789", una por línea. */
export function parseGroups(text: string) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 400)
    .map((line) => {
      const parts = line.split(";").map((x) => x.trim());
      const name = (parts[0] ?? "").slice(0, 60);
      let seats = 0;
      let rest = parts.slice(1);
      if (rest[0] && /^\d{1,2}$/.test(rest[0])) {
        seats = Number(rest[0]);
        rest = rest.slice(1);
      }
      const phone = rest.length > 1 && /^[\d\s+()-]{8,20}$/.test(rest[rest.length - 1]!) ? rest.pop()! : "";
      const members = rest
        .join(",")
        .split(",")
        .map((m) => m.trim().slice(0, 60))
        .filter(Boolean);
      seats = Math.max(1, Math.min(20, seats || members.length || 1));
      return { name, seats, members: members.slice(0, seats).join(", "), phone };
    })
    .filter((g) => g.name);
}

/** Resumen de confirmaciones para el panel. */
export function rsvpTotals(
  groups: { id: string; seats: number }[],
  answers: { groupId: string | null; going: number; seats: number; people: { va: boolean }[] }[],
) {
  const answered = new Set(answers.map((a) => a.groupId).filter(Boolean));
  const going = answers.reduce((n, a) => n + a.going, 0);
  const notGoing = answers.reduce((n, a) => n + a.people.filter((p) => !p.va).length, 0);
  const invitedSeats = groups.reduce((n, g) => n + g.seats, 0);
  const pendingGroups = groups.filter((g) => !answered.has(g.id)).length;
  return { going, notGoing, invitedSeats, pendingGroups, answers: answers.length };
}

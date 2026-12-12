/** Slug legible para el link: "ana-y-juan-k7m2". */
export function slugBase(text: string) {
  return (
    text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/&/g, " y ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/g, "") || "invitacion"
  );
}

export function withSuffix(base: string, suffix: string) {
  return `${base}-${suffix}`;
}

/** Solo lo que puede generar slugBase + sufijo. */
export function isValidSlug(slug: string) {
  return /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(slug);
}

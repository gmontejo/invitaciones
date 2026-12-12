import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ *
 * Usuarios (tablas de Auth.js)
 * ------------------------------------------------------------------ */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name"),
    /** Siempre en minúsculas (normalizeEmail). */
    email: text("email").notNull(),
    emailVerified: timestamp("email_verified", { withTimezone: true }),
    image: text("image"),
    /** NULL para quien entró solo con Google. */
    passwordHash: text("password_hash"),
    isAdmin: boolean("is_admin").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_unique").on(t.email)],
);

export const accounts = pgTable(
  "accounts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

/* ------------------------------------------------------------------ *
 * Invitaciones
 * ------------------------------------------------------------------ */

export const EVENT_TYPES = ["casamiento", "cumple", "quince", "bautismo"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/**
 * Las fotos del builder (portada, bienvenida, galería) y la música. Guardamos
 * la clave del archivo en el storage, nunca una URL: las URLs son firmadas y
 * vencen.
 */
export type InvitationMedia = Partial<
  Record<"hero" | "intro" | "g1" | "g2" | "g3" | "g4" | "music", { key: string; name?: string }>
>;

export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Parte del link público: /i/{slug}. */
    slug: text("slug").notNull(),
    tipo: text("tipo").$type<EventType>().notNull(),
    /** Índice del estilo dentro del tipo (paleta y tipografía). */
    estilo: integer("estilo").notNull().default(0),
    /** Los textos y secciones del builder, tal como los guarda la plantilla. */
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    media: jsonb("media").$type<InvitationMedia>().notNull().default({}),
    /** Copia de nombres y fecha para listar sin parsear `data`. */
    title: text("title").notNull().default(""),
    eventDate: timestamp("event_date", { withTimezone: true }),
    /** Pagó la base: el link funciona para los invitados. */
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** La marcó como final: se puede copiar el link y compartirla. */
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
    /** Extras pagos (claves de domain/pricing). */
    extras: jsonb("extras").$type<string[]>().notNull().default([]),
    /** Secreto de la página para subir fotos (va en el QR). */
    photoToken: text("photo_token").notNull(),
    /** Secreto de la pantalla que muestra las fotos en vivo. */
    wallToken: text("wall_token").notNull(),
    /** Secreto de la lista de puerta (check-in). */
    doorToken: text("door_token").notNull(),
    /** Hasta cuándo se guardan las fotos de los invitados. */
    photosExpireAt: timestamp("photos_expire_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("invitations_slug_unique").on(t.slug),
    uniqueIndex("invitations_photo_token_unique").on(t.photoToken),
    uniqueIndex("invitations_wall_token_unique").on(t.wallToken),
    uniqueIndex("invitations_door_token_unique").on(t.doorToken),
    index("invitations_owner_idx").on(t.ownerId),
  ],
);

/** Un grupo de invitados con su link propio (?g=token) y sus lugares. */
export const guestGroups = pgTable(
  "guest_groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invitationId: uuid("invitation_id")
      .notNull()
      .references(() => invitations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    seats: integer("seats").notNull().default(1),
    /** Nombres separados por coma, para que la invitación los salude. */
    members: text("members").notNull().default(""),
    phone: text("phone").notNull().default(""),
    token: text("token").notNull(),
    /** Mesa asignada (extra de check-in). */
    tableName: text("table_name").notNull().default(""),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("guest_groups_token_unique").on(t.token),
    index("guest_groups_invitation_idx").on(t.invitationId),
  ],
);

export type RsvpPerson = { nombre: string; va: boolean; menu: string };

export const rsvps = pgTable(
  "rsvps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invitationId: uuid("invitation_id")
      .notNull()
      .references(() => invitations.id, { onDelete: "cascade" }),
    groupId: uuid("group_id").references(() => guestGroups.id, { onDelete: "set null" }),
    groupName: text("group_name").notNull().default(""),
    seats: integer("seats").notNull().default(1),
    going: integer("going").notNull().default(0),
    people: jsonb("people").$type<RsvpPerson[]>().notNull().default([]),
    song: text("song").notNull().default(""),
    message: text("message").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rsvps_invitation_idx").on(t.invitationId, t.createdAt)],
);

export const guestbook = pgTable(
  "guestbook",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invitationId: uuid("invitation_id")
      .notNull()
      .references(() => invitations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    message: text("message").notNull(),
    hidden: boolean("hidden").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("guestbook_invitation_idx").on(t.invitationId, t.createdAt)],
);

/* ------------------------------------------------------------------ *
 * Fotos en vivo
 * ------------------------------------------------------------------ */

export const photos = pgTable(
  "photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invitationId: uuid("invitation_id")
      .notNull()
      .references(() => invitations.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    thumbKey: text("thumb_key").notNull(),
    width: integer("width").notNull().default(0),
    height: integer("height").notNull().default(0),
    bytes: integer("bytes").notNull().default(0),
    /** Nombre que puso el invitado (opcional). */
    author: text("author").notNull().default(""),
    /** Se crea al pedir la URL de subida; pasa a ready cuando el archivo llegó. */
    ready: boolean("ready").notNull().default(false),
    /** Ocultada por el dueño: no sale en la pantalla ni en la descarga. */
    hidden: boolean("hidden").notNull().default(false),
    shownCount: integer("shown_count").notNull().default(0),
    lastShownAt: timestamp("last_shown_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("photos_invitation_idx").on(t.invitationId, t.ready, t.createdAt)],
);

/* ------------------------------------------------------------------ *
 * Pagos
 * ------------------------------------------------------------------ */

export const paymentStatus = pgEnum("payment_status", [
  "pending",
  "approved",
  "rejected",
  "refunded",
]);
export type PaymentStatusValue = (typeof paymentStatus.enumValues)[number];

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invitationId: uuid("invitation_id")
      .notNull()
      .references(() => invitations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Claves de domain/pricing que compra este pago. */
    items: jsonb("items").$type<string[]>().notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("ARS"),
    status: paymentStatus("status").notNull().default("pending"),
    provider: text("provider").notNull(),
    /** ID de la preferencia de Checkout Pro. */
    providerReference: text("provider_reference"),
    providerPaymentId: text("provider_payment_id"),
    providerStatus: text("provider_status"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    /** Cuándo se aplicó a la invitación: evita aplicarlo dos veces. */
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("payments_invitation_idx").on(t.invitationId),
    index("payments_provider_payment_idx").on(t.providerPaymentId),
  ],
);

export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    externalId: text("external_id").notNull(),
    body: jsonb("body"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("webhook_deliveries_unique").on(t.provider, t.externalId)],
);

/* ------------------------------------------------------------------ *
 * Relaciones
 * ------------------------------------------------------------------ */

export const invitationsRelations = relations(invitations, ({ one, many }) => ({
  owner: one(users, { fields: [invitations.ownerId], references: [users.id] }),
  groups: many(guestGroups),
  rsvps: many(rsvps),
  photos: many(photos),
  payments: many(payments),
}));

export const guestGroupsRelations = relations(guestGroups, ({ one }) => ({
  invitation: one(invitations, {
    fields: [guestGroups.invitationId],
    references: [invitations.id],
  }),
}));

export const rsvpsRelations = relations(rsvps, ({ one }) => ({
  invitation: one(invitations, { fields: [rsvps.invitationId], references: [invitations.id] }),
  group: one(guestGroups, { fields: [rsvps.groupId], references: [guestGroups.id] }),
}));

export const photosRelations = relations(photos, ({ one }) => ({
  invitation: one(invitations, { fields: [photos.invitationId], references: [invitations.id] }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  invitation: one(invitations, {
    fields: [payments.invitationId],
    references: [invitations.id],
  }),
}));

export type Invitation = typeof invitations.$inferSelect;
export type Photo = typeof photos.$inferSelect;

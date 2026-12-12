"use server";

import { eq } from "drizzle-orm";
import { AuthError } from "next-auth";
import { z } from "zod";

import { db } from "@/db";
import { users } from "@/db/schema";
import { signIn, signOut } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { normalizeEmail, safeNext } from "@/lib/utils";

export type ActionState = { error?: string; notice?: string };

export async function signInWithPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Completá tu email y tu contraseña." };
  try {
    await signIn("credentials", { email, password, redirectTo: safeNext(formData.get("next")) });
  } catch (error) {
    if (error instanceof AuthError) return { error: "El email o la contraseña no coinciden." };
    throw error;
  }
  return {};
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: safeNext(formData.get("next")) });
}

const signUpSchema = z.object({
  name: z.string().trim().min(2, { error: "Escribí tu nombre" }).max(80),
  email: z.email({ error: "Revisá el email" }).max(200),
  password: z.string().min(8, { error: "La contraseña tiene que tener al menos 8 caracteres" }).max(200),
});

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    name: formData.get("name"),
    email: normalizeEmail(String(formData.get("email") ?? "")),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." };
  const { name, email, password } = parsed.data;

  const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (existing) {
    return {
      error: existing.passwordHash
        ? "Ya hay una cuenta con ese email. Entrá con tu contraseña."
        : "Ese email ya entró con Google. Usá «Continuar con Google».",
    };
  }

  await db.insert(users).values({ name, email, passwordHash: await hashPassword(password) });

  try {
    await signIn("credentials", { email, password, redirectTo: safeNext(formData.get("next")) });
  } catch (error) {
    if (error instanceof AuthError) return { error: "La cuenta se creó, pero no pudimos entrar. Probá de nuevo." };
    throw error;
  }
  return {};
}

export async function logOut() {
  await signOut({ redirectTo: "/" });
}

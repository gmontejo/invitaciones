import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { and, eq, isNull } from "drizzle-orm";
import NextAuth, { type DefaultSession, type NextAuthConfig } from "next-auth";
import "next-auth/jwt";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";

import { db } from "@/db";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/password";
import { normalizeEmail } from "@/lib/utils";

declare module "next-auth" {
  interface Session {
    user: { id: string; isAdmin: boolean } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    isAdmin?: boolean;
  }
}

const hasGoogle = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

const providers: NextAuthConfig["providers"] = [
  Credentials({
    name: "Email y contraseña",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Contraseña", type: "password" },
    },
    async authorize(raw) {
      const email = typeof raw?.email === "string" ? normalizeEmail(raw.email) : "";
      const password = typeof raw?.password === "string" ? raw.password : "";
      if (!email || !password) return null;

      const user = await db.query.users.findFirst({ where: eq(users.email, email) });

      // Quien entró con Google no tiene contraseña. Se hashea igual para que
      // el tiempo de respuesta no delate si el email existe.
      if (!user?.passwordHash) {
        await hashPassword(password);
        return null;
      }
      if (!(await verifyPassword(user.passwordHash, password))) return null;

      return { id: user.id, email: user.email, name: user.name, image: user.image };
    },
  }),
];

if (hasGoogle) {
  providers.unshift(
    Google({
      // Google verifica el email: vincular por email es seguro y evita el
      // error OAuthAccountNotLinked a quien ya tenía cuenta con contraseña.
      allowDangerousEmailAccountLinking: true,
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: { strategy: "jwt" },
  trustHost: true,
  pages: { signIn: "/ingresar", error: "/ingresar" },
  providers,
  callbacks: {
    async jwt({ token, user, account, profile, trigger }) {
      if (user?.id && account?.provider === "google" && profile?.email_verified) {
        await db
          .update(users)
          .set({ emailVerified: new Date() })
          .where(and(eq(users.id, user.id), isNull(users.emailVerified)));
      }
      if (user?.id || trigger === "update") {
        const id = user?.id ?? token.sub;
        if (id) {
          const fresh = await db.query.users.findFirst({
            where: eq(users.id, id),
            columns: { id: true, isAdmin: true },
          });
          if (fresh) {
            token.sub = fresh.id;
            token.isAdmin = fresh.isAdmin;
          }
        }
      }
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      session.user.isAdmin = token.isAdmin ?? false;
      return session;
    },
  },
});

export const googleEnabled = hasGoogle;

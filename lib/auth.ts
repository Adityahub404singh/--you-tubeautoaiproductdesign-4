import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
import { NextAuthOptions } from "next-auth";
import { decode as defaultDecode } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

// ---------------------------------------------------------------------------
// Session safety notes
// - NEXTAUTH_SECRET must be ONE fixed value, identical on every server instance
//   and unchanged between deploys. If it changes, old login cookies cannot be
//   decrypted ("JWT_SESSION_ERROR decryption operation failed"). Users just log
//   in again once; nothing is lost.
// ---------------------------------------------------------------------------
const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;
const DB_REFRESH_EVERY_MS = 5 * 60 * 1000;

if (process.env.NODE_ENV === "production" && !process.env.NEXTAUTH_SECRET) {
  console.error(
    "[AUTH] NEXTAUTH_SECRET is missing in production. Set one permanent value in your host environment variables."
  );
}

let lastJwtWarnAt = 0;

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  useSecureCookies: process.env.NODE_ENV === "production",
  cookies: {
    state: {
      name:
        process.env.NODE_ENV === "production"
          ? "__Secure-next-auth.state"
          : "next-auth.state",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 900,
      },
    },
    pkceCodeVerifier: {
      name:
        process.env.NODE_ENV === "production"
          ? "__Secure-next-auth.pkce.code_verifier"
          : "next-auth.pkce.code_verifier",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 900,
      },
    },
  },
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_SEC,
  },
  jwt: {
    // A cookie made with an old/other secret must behave like "not logged in",
    // never like a crash. Returning null makes next-auth clear that cookie.
    async decode(params) {
      try {
        return await defaultDecode(params);
      } catch {
        return null;
      }
    },
  },
  logger: {
    error(code, metadata) {
      if (code === "JWT_SESSION_ERROR") {
        const now = Date.now();
        if (now - lastJwtWarnAt > 60_000) {
          lastJwtWarnAt = now;
          console.warn(
            "[AUTH] An old or invalid login cookie was ignored (usually NEXTAUTH_SECRET changed). User must log in again. Check that NEXTAUTH_SECRET is the same on every instance."
          );
        }
        return;
      }
      console.error(`[NEXTAUTH ${code}]`, metadata);
    },
    warn(code) {
      console.warn(`[NEXTAUTH ${code}]`);
    },
    debug() {
      // silent
    },
  },
  pages: {
    signIn: "/login",
  },

  providers: [
    GoogleProvider({
      httpOptions: { timeout: 20000 },
      clientId:
        process.env.GOOGLE_CLIENT_ID ||
        process.env.YOUTUBE_CLIENT_ID ||
        "",
      clientSecret:
        process.env.GOOGLE_CLIENT_SECRET ||
        process.env.YOUTUBE_CLIENT_SECRET ||
        "",
    }),

    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }
        try {
          const cleanEmail = credentials.email.toLowerCase().trim();
          const user = await prisma.user.findUnique({
            where: { email: cleanEmail },
          });
          if (!user || !user.password) {
            return null;
          }
          const valid = await bcrypt.compare(credentials.password, user.password);
          if (!valid) {
            return null;
          }
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role || "user",
            plan: user.plan || "free",
          };
        } catch (error: unknown) {
          console.error(
            "[NEXTAUTH AUTHORIZE ERROR]:",
            error instanceof Error ? error.message : "Unknown error"
          );
          return null;
        }
      },
    }),
  ],

  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google" && user.email) {
        try {
          const cleanEmail = user.email.toLowerCase().trim();
          const existingUser = await prisma.user.findUnique({
            where: { email: cleanEmail },
          });
          if (!existingUser) {
            await prisma.user.create({
              data: {
                email: cleanEmail,
                name: user.name || "Google User",
                role: "user",
                plan: "free",
              },
            });
          }
        } catch (error: unknown) {
          console.error(
            "[NEXTAUTH GOOGLE SIGNIN DB ERROR]:",
            error instanceof Error ? error.message : "Unknown error"
          );
        }
      }
      return true;
    },

    async jwt({ token, user, account }) {
      if (user && account?.provider === "credentials") {
        token.id = user.id;
        token.role = user.role || "user";
        token.plan = user.plan || "free";
        token.refreshedAt = Date.now();
      }

      if (account?.provider === "google" && user?.email) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { email: user.email.toLowerCase().trim() },
          });
          if (dbUser) {
            token.id = dbUser.id;
            token.role = dbUser.role || "user";
            token.plan = dbUser.plan || "free";
            token.refreshedAt = Date.now();
          }
        } catch (error) {
          console.error(
            "[NEXTAUTH JWT DB ERROR]:",
            error instanceof Error ? error.message : "Unknown error"
          );
        }
      }

      // Re-read role/plan from the database only every few minutes
      // (before: one database query on EVERY request, which made sessions slow).
      if (!user && token.email) {
        const lastRefresh = typeof token.refreshedAt === "number" ? token.refreshedAt : 0;
        if (!token.id || Date.now() - lastRefresh > DB_REFRESH_EVERY_MS) {
          try {
            const dbUser = await prisma.user.findUnique({
              where: { email: token.email.toLowerCase().trim() },
            });
            if (dbUser) {
              token.id = dbUser.id;
              token.role = dbUser.role || "user";
              token.plan = dbUser.plan || "free";
              token.refreshedAt = Date.now();
            }
          } catch (error) {
            console.error(
              "[NEXTAUTH JWT REFRESH ERROR]:",
              error instanceof Error ? error.message : "Unknown error"
            );
          }
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id || token.sub;
        session.user.role = token.role || "user";
        session.user.plan = token.plan || "free";
      }
      return session;
    },
  },
};



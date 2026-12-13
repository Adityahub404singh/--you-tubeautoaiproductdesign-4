import "next-auth"
import "next-auth/jwt"
import type { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface User {
    role?: string
    plan?: string
  }

  interface Session {
    accessToken?: string
    user: {
      id?: string
      role?: string
      plan?: string
    } & DefaultSession["user"]
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string
    role?: string
    plan?: string
  }
}

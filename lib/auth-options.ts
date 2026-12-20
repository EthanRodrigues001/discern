import type { BetterAuthOptions } from "better-auth";
import { pool } from "./db.ts";

const env = process.env;

export const providers = [
  env.GITHUB_CLIENT_ID ? "github" : null,
  env.GOOGLE_CLIENT_ID ? "google" : null,
].filter((p) => p !== null);

export const passwordLogin = env.ENABLE_PASSWORD_LOGIN === "1";

export const authOptions = {
  database: pool,
  emailAndPassword: { enabled: passwordLogin },
  socialProviders: {
    ...(env.GITHUB_CLIENT_ID && {
      github: { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET! },
    }),
    ...(env.GOOGLE_CLIENT_ID && {
      google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET! },
    }),
  },
} satisfies BetterAuthOptions;

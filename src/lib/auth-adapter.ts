import type { Adapter, AdapterAccount, AdapterUser } from "next-auth/adapters";
import { db } from "@/lib/db";

export function minimalPrismaAdapter(): Adapter {
  return {
    async createUser(user) {
      const created = await db.user.create({
        data: {
          name: user.name,
          email: user.email,
          emailVerified: user.emailVerified,
          image: user.image,
        },
      });
      return created as AdapterUser;
    },

    async getUser(id) {
      const user = await db.user.findUnique({ where: { id } });
      return (user as AdapterUser) ?? null;
    },

    async getUserByEmail(email) {
      const user = await db.user.findUnique({ where: { email } });
      return (user as AdapterUser) ?? null;
    },

    async getUserByAccount({ provider, providerAccountId }) {
      const account = await db.account.findUnique({
        where: { provider_providerAccountId: { provider, providerAccountId } },
        include: { user: true },
      });
      return (account?.user as AdapterUser) ?? null;
    },

    async linkAccount(account) {
      await db.account.create({ data: account as AdapterAccount });
    },

    // JWT strategy never calls session methods — stubs satisfy the type.
    async createSession() { return null as never; },
    async getSessionAndUser() { return null; },
    async updateSession() { return null; },
    async deleteSession() { return; },
  };
}

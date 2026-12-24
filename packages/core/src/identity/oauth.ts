import { systemDb } from "@ervwork/database";
import type { ClientInfo } from "../context";
import { AppError } from "../errors";
import { recordSecurityEvent, revokeOtherSessions } from "./sessions";

export interface ProviderProfile {
  provider: string;
  providerAccountId: string;
  email: string | null | undefined;
  /** True only if the provider vouches for the address. */
  emailVerified: boolean;
  name: string | null | undefined;
}

/** Finds, links or creates the user behind a provider sign-in (ADR-005). */
export async function resolveProviderUser(profile: ProviderProfile, client: ClientInfo): Promise<string> {
  const { provider, providerAccountId } = profile;
  return systemDb().$transaction(async (tx) => {
    const account = await tx.account.findUnique({ where: { provider_providerAccountId: { provider, providerAccountId } } });
    if (account) return account.userId;

    const email = profile.email?.trim().toLowerCase();
    if (!email || !profile.emailVerified) {
      throw new AppError("FORBIDDEN", "That provider did not confirm your email address. Sign in with email and password instead.");
    }
    const existing = await tx.user.findUnique({ where: { email } });
    if (existing && !existing.emailVerifiedAt) {
      // Whoever registered this address never proved it was theirs, so nothing they set up may survive.
      await tx.user.update({
        where: { id: existing.id },
        data: { emailVerifiedAt: new Date(), passwordHash: null, totpSecret: null, totpEnabledAt: null },
      });
      await tx.account.deleteMany({ where: { userId: existing.id } });
      await tx.authToken.deleteMany({ where: { userId: existing.id } });
      await revokeOtherSessions(tx, existing.id);
    }
    const user = existing ?? (await tx.user.create({
      data: { email, name: profile.name?.trim().slice(0, 80) || email.split("@")[0]!, emailVerifiedAt: new Date() },
    }));
    await tx.account.create({ data: { userId: user.id, provider, providerAccountId } });
    await recordSecurityEvent(tx, user.id, "provider_linked", client);
    return user.id;
  });
}

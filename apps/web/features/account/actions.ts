"use server";

import { z } from "zod";
import {
  beginTwoFactor, changePassword, confirmTwoFactor, createAccessToken, disableTwoFactor, requireTenant, revokeAccessToken, revokeSession, updateProfile,
} from "@ervwork/core";
import { accessTokenSchema, changePasswordSchema, idSchema, profileSchema, totpCodeSchema } from "@ervwork/validation";
import { toDataURL } from "qrcode";
import { userAction } from "@/lib/action";

type Code = z.input<typeof totpCodeSchema>;
type Id = z.input<typeof idSchema>;
const none = z.object({});
const profile = userAction(profileSchema, ({ user }, input) => updateProfile(user.id, input));
const password = userAction(changePasswordSchema, ({ user, sessionId }, input, client) => changePassword(user.id, sessionId, input, client));
const begin = userAction(none, async ({ user }) => {
  const { secret, uri } = await beginTwoFactor(user.id);
  return { secret, qr: await toDataURL(uri, { margin: 2, width: 200 }) };
});
const confirm = userAction(totpCodeSchema, ({ user, sessionId }, { code }, client) => confirmTwoFactor(user.id, sessionId, code, client));
const disable = userAction(totpCodeSchema, ({ user }, { code }, client) => disableTwoFactor(user.id, code, client));
const endSession = userAction(idSchema, ({ user }, { id }) => revokeSession(user.id, id));
const createToken = userAction(accessTokenSchema, async ({ user }, { organizationId, ...input }, client) =>
  createAccessToken(await requireTenant(user.id, { id: organizationId }), input, client));
const revokeToken = userAction(idSchema, ({ user }, { id }, client) => revokeAccessToken(user.id, id, client));

export async function updateProfileAction(input: z.input<typeof profileSchema>) { return profile(input); }
export async function changePasswordAction(input: z.input<typeof changePasswordSchema>) { return password(input); }
export async function beginTwoFactorAction() { return begin({}); }
export async function confirmTwoFactorAction(input: Code) { return confirm(input); }
export async function disableTwoFactorAction(input: Code) { return disable(input); }
export async function endSessionAction(input: Id) { return endSession(input); }
export async function createTokenAction(input: z.input<typeof accessTokenSchema>) { return createToken(input); }
export async function revokeTokenAction(input: Id) { return revokeToken(input); }

// Sets up and passes a second step through the API, for the two-factor tests.
import type request from "supertest";
import { auth } from "../src/lib/supabase/client";
import { limits } from "../src/lib/security/limits";
import { passkey } from "./passkey";
import { PASSWORD, prisma } from "./helpers";
import { totp } from "./totp";

export type Browser = ReturnType<typeof request.agent>;

export const PHONE = "+15550001234";

export const lastCode = async () =>
  (await prisma.$queryRawUnsafe<{ otp: string }[]>("SELECT otp FROM testing.sms ORDER BY id DESC LIMIT 1"))[0]!.otp;

export async function givePhone(userId: string, phone = PHONE) {
  await auth.updateUser(userId, { phone, phone_confirm: true });
  await prisma.user.update({ where: { id: userId }, data: { phone } });
}

export const start = (agent: Browser, type: string, currentPassword: string | undefined = PASSWORD) =>
  agent.post("/api/account/two-factor").send({ type, currentPassword });

export const finish = (agent: Browser, methodId: string, body: object) =>
  agent.post(`/api/account/two-factor/${methodId}/verify`).send(body);

export async function addApp(agent: Browser) {
  const { body } = await start(agent, "totp").expect(200);
  const secret = body.totp.secret as string;
  const done = await finish(agent, body.methodId, { challengeId: body.challengeId, code: totp(secret) }).expect(200);
  return { methodId: body.methodId as string, secret, recoveryCodes: done.body.recoveryCodes as string[] | undefined };
}

export async function addText(agent: Browser) {
  limits.reset();
  const { body } = await start(agent, "sms").expect(200);
  const done = await finish(agent, body.methodId, { challengeId: body.challengeId, code: await lastCode() }).expect(200);
  return { methodId: body.methodId as string, recoveryCodes: done.body.recoveryCodes as string[] | undefined };
}

export async function addPasskey(agent: Browser) {
  const key = passkey();
  const { body } = await start(agent, "webauthn").expect(200);
  const done = await finish(agent, body.methodId, {
    challengeId: body.challengeId,
    credential: key.create(body.webauthn),
  }).expect(200);
  return { methodId: body.methodId as string, key, recoveryCodes: done.body.recoveryCodes as string[] | undefined };
}

export const challenge = (agent: Browser, methodId: string) =>
  agent.post("/api/auth/second-step/challenge").send({ methodId });

export const answer = (agent: Browser, body: object) => agent.post("/api/auth/second-step/verify").send(body);

export async function passApp(agent: Browser, { methodId, secret }: { methodId: string; secret: string }) {
  const { body } = await challenge(agent, methodId).expect(200);
  return answer(agent, { methodId, challengeId: body.challengeId, code: totp(secret) }).expect(200);
}

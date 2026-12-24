import { hash, verify } from "@node-rs/argon2";
import { Prisma, prisma } from "../../db";
import { conflict, unauthorized } from "../../middleware/errorHandler";
import type { LoginInput, RegisterInput, SessionUser } from "./schema";

const BAD_CREDENTIALS = "Email or password is incorrect.";
// Verified against when the email is unknown, so both failures take similar time.
const dummyHash = hash("not-a-real-password");

export async function register(input: RegisterInput): Promise<SessionUser> {
  const passwordHash = await hash(input.password);
  try {
    return await prisma.user.create({
      data: { email: input.email, passwordHash },
      select: { id: true, email: true },
    });
  } catch (error) {
    // The unique index also covers logically deleted accounts (R-14).
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("This email is already in use.");
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<SessionUser> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const valid = await verify(user?.passwordHash ?? (await dummyHash), input.password);
  if (!user || !valid || user.deletedAt) throw unauthorized(BAD_CREDENTIALS);
  return { id: user.id, email: user.email };
}

export async function currentUser(id: string): Promise<SessionUser> {
  const user = await prisma.user.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, email: true },
  });
  if (!user) throw unauthorized();
  return user;
}

/**
 * How a user is shown to others. Until accounts have a stored handle (009 research R12), it is the
 * name part of the email.
 */
export function publicHandle(user: { email: string }): string {
  return `@${user.email.split("@")[0]}`;
}

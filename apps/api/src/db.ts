import { Prisma, PrismaClient } from "../../../prisma/generated/index.js";

export const prisma = new PrismaClient();
export { Prisma };
export type Tx = Prisma.TransactionClient;
export type { ProgramHistory, User } from "../../../prisma/generated/index.js";

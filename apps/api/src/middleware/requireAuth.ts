import type { Request, RequestHandler } from "express";
import { prisma } from "../db";
import { unauthorized } from "./errorHandler";

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const id = req.session.userId;
  const user = id
    ? await prisma.user.findFirst({ where: { id, deletedAt: null }, select: { id: true } })
    : null;
  if (!user) throw unauthorized();
  next();
};

/** The logged-in user's id. Only valid behind `requireAuth`. */
export function userId(req: Request): string {
  if (!req.session.userId) throw unauthorized();
  return req.session.userId;
}

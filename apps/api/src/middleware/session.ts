import connectPgSimple from "connect-pg-simple";
import session from "express-session";
import pg from "pg";

declare module "express-session" {
  interface SessionData {
    userId: string;
  }
}

export const SESSION_COOKIE = "sid";
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

export function createSession() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const Store = connectPgSimple(session);
  const middleware = session({
    name: SESSION_COOKIE,
    secret: process.env.SESSION_SECRET as string,
    store: new Store({ pool, tableName: "session", pruneSessionInterval: false }),
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: SEVEN_DAYS,
    },
  });
  return { middleware, close: () => pool.end() };
}

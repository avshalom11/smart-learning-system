// Vercel serverless entry point: wraps the Express app and bootstraps a fresh
// database (session table, course catalog, demo account) once per cold start.
import type { IncomingMessage, ServerResponse } from "node:http";
import app from "./app";
import { pool } from "@workspace/db";
import { logger } from "./lib/logger";
import { ensureDemoUser, ensureDemoStudySessions } from "./lib/seed-demo";
import { ensureSessionTable, ensureCatalog, ensureDemoAcademicData } from "./lib/seed-catalog";

let ready: Promise<void> | null = null;

async function bootstrap(): Promise<void> {
  const client = await pool.connect();
  try {
    // Serialise bootstrap across concurrent cold starts.
    await client.query("SELECT pg_advisory_lock(727001)");
    await ensureSessionTable();
    await ensureCatalog();
    const studentId = await ensureDemoUser();
    if (studentId != null) {
      await ensureDemoAcademicData(studentId);
      await ensureDemoStudySessions(studentId);
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(727001)").catch(() => {});
    client.release();
  }
}

function init(): Promise<void> {
  if (!ready) {
    ready = bootstrap().catch((err) => {
      logger.error({ err }, "Bootstrap failed");
      ready = null;
    });
  }
  return ready;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await init();
  return (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}

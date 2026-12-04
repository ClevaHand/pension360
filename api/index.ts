import { Request, Response } from "express";
import { initDb } from "../src/db";
import { app } from "../src/server";

let databaseInitialization: Promise<"postgres" | "memory"> | undefined;

export default async function handler(req: Request, res: Response): Promise<void> {
  databaseInitialization ??= initDb(process.env.DATABASE_URL);
  await databaseInitialization;
  app(req, res);
}

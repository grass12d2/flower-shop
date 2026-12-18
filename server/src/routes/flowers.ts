import { Router } from "express";
import { prisma } from "../db.js";

export const flowersRouter = Router();

// GET /api/flowers — каталог
flowersRouter.get("/", async (_req, res) => {
  const flowers = await prisma.flower.findMany({ orderBy: { id: "asc" } });
  res.json(flowers);
});

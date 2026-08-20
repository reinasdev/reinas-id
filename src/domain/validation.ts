import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email().max(320);
export const magicCodeSchema = z
  .string()
  .regex(/^\d{6}$/, "Informe os 6 dígitos");
export const nameSchema = z.string().trim().min(2).max(100);
export const opaqueTokenSchema = z.string().min(20).max(200);

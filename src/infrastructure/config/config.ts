/**
 * Config Module
 * 
 * Централизованное управление конфигурацией
 * Следует принципу Single Responsibility
 */

import { z } from "zod";

/**
 * Схема валидации переменных окружения
 */
const EnvSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().min(1, "TELEGRAM_BOT_TOKEN is required"),
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
  ENCRYPTION_KEY: z.string().min(32, "ENCRYPTION_KEY must be at least 32 characters"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  MONITOR_INTERVAL_MINUTES: z.coerce.number().int().positive().default(5),
  MONITOR_BATCH_SIZE: z.coerce.number().int().positive().default(10),
});

export type EnvConfig = z.infer<typeof EnvSchema>;

/**
 * Загруженная и валидированная конфигурация
 */
let config: EnvConfig | null = null;

/**
 * Получение конфигурации с валидацией
 */
export function getConfig(): EnvConfig {
  if (config) {
    return config;
  }

  try {
    config = EnvSchema.parse(process.env);
    return config;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const messages = error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join("\n");
      throw new Error(`Configuration validation failed:\n${messages}`);
    }
    throw error;
  }
}

/**
 * Отдельные геттеры для удобства
 */
export const botToken = () => getConfig().TELEGRAM_BOT_TOKEN;
export const geminiApiKey = () => getConfig().GEMINI_API_KEY;
export const encryptionKey = () => getConfig().ENCRYPTION_KEY;
export const databaseUrl = () => getConfig().DATABASE_URL;
export const isDevelopment = () => getConfig().NODE_ENV === "development";
export const isProduction = () => getConfig().NODE_ENV === "production";
export const monitorInterval = () => getConfig().MONITOR_INTERVAL_MINUTES;
export const monitorBatchSize = () => getConfig().MONITOR_BATCH_SIZE;

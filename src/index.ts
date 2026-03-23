/**
 * Kwork AI Bot - Main Entry Point
 * 
 * Telegram bot для мониторинга биржи Kwork с AI-генерацией откликов
 * 
 * Архитектура:
 * - Domain Layer: Entities, Value Objects, Repository/Service Interfaces
 * - Infrastructure Layer: Prisma repositories, External services (Kwork, Gemini)
 * - Interfaces Layer: Bot handlers, Keyboards
 * 
 * Принципы SOLID:
 * - SRP: Каждый класс отвечает за одну задачу
 * - OCP: Открыт для расширения, закрыт для модификации
 * - LSP: Подклассы заменяемы базовыми классами
 * - ISP: Интерфейсы специфичны для клиентов
 * - DIP: Зависимость от абстракций, не от деталей
 */

import { container } from "./infrastructure/container.js";
import { disconnectDatabase } from "./infrastructure/database/prisma.js";
import type { BotService } from "./interfaces/bot/bot-service.js";
import type { MonitorService } from "./infrastructure/monitor/monitor-service.js";

/**
 * Главная функция запуска приложения
 */
async function main(): Promise<void> {
  console.log("🚀 Starting Kwork AI Bot...");
  console.log(`📅 Date: ${new Date().toISOString()}`);

  let botService: BotService | null = null;
  let monitorService: MonitorService | null = null;

  try {
    // Инициализация зависимостей
    await container.initialize();

    // Получение сервисов
    botService = container.getByName<BotService>("botService");
    monitorService = container.getByName<MonitorService>("monitorService");

    // Обработчики сигналов для graceful shutdown
    setupGracefulShutdown(botService, monitorService);

    // Запуск бота
    console.log("🤖 Starting Telegram bot...");
    await botService.start();

    // Запуск мониторинга
    console.log("🔍 Starting exchange monitor...");
    await monitorService.start();

    console.log("✅ Bot is running successfully!");
    console.log("📊 Press Ctrl+C to stop");
  } catch (error) {
    console.error("❌ Failed to start bot:", error);
    await cleanup(botService, monitorService);
    process.exit(1);
  }
}

/**
 * Настройка graceful shutdown
 */
function setupGracefulShutdown(
  botService: BotService,
  monitorService: MonitorService
): void {
  const shutdown = async (signal: string): Promise<void> => {
    console.log(`\n🛑 Received ${signal}, shutting down gracefully...`);
    await cleanup(botService, monitorService);
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  // Обработка uncaught exceptions
  process.on("uncaughtException", (error) => {
    console.error("💥 Uncaught Exception:", error);
    shutdown("uncaughtException");
  });

  // Обработка unhandled rejections
  process.on("unhandledRejection", (reason, promise) => {
    console.error("💥 Unhandled Rejection at:", promise, "reason:", reason);
    shutdown("unhandledRejection");
  });
}

/**
 * Очистка ресурсов при остановке
 */
async function cleanup(
  botService: BotService | null,
  monitorService: MonitorService | null
): Promise<void> {
  console.log("🧹 Cleaning up resources...");

  // Остановка бота
  if (botService) {
    try {
      await botService.stop();
      console.log("✅ Bot stopped");
    } catch (error) {
      console.error("⚠️ Error stopping bot:", error);
    }
  }

  // Остановка мониторинга
  if (monitorService) {
    try {
      await monitorService.stop();
      console.log("✅ Monitor stopped");
    } catch (error) {
      console.error("⚠️ Error stopping monitor:", error);
    }
  }

  // Закрытие соединения с БД
  try {
    await disconnectDatabase();
    console.log("✅ Database disconnected");
  } catch (error) {
    console.error("⚠️ Error disconnecting database:", error);
  }

  console.log("👋 Goodbye!");
}

// Запуск приложения
main().catch((error) => {
  console.error("💥 Fatal error:", error);
  process.exit(1);
});

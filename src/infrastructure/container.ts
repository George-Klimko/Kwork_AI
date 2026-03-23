/**
 * Dependency Injection Container
 * 
 * Централизованная регистрация зависимостей
 * Следует принципу Dependency Inversion (DIP)
 */

import { config } from "dotenv";
import { Bot } from "grammy";
import { EncryptionService } from "../infrastructure/encryption/encryption-service.js";
import { UserRepository } from "../infrastructure/repositories/user-repository.js";
import { FilterRepository } from "../infrastructure/repositories/filter-repository.js";
import { ProjectRepository } from "../infrastructure/repositories/project-repository.js";
import { SentProjectRepository } from "../infrastructure/repositories/sent-project-repository.js";
import { ResponseDraftRepository } from "../infrastructure/repositories/response-draft-repository.js";
import { KworkService } from "../infrastructure/kwork/kwork-service.js";
import { GeminiService } from "../infrastructure/gemini/gemini-service.js";
import { MonitorService } from "../infrastructure/monitor/monitor-service.js";
import { NotificationService } from "../infrastructure/notification/notification-service.js";
import { BotService } from "../interfaces/bot/bot-service.js";
import type { IKworkService } from "../domain/service-interfaces.js";
import { checkDatabaseConnection } from "../infrastructure/database/prisma.js";

// Загружаем переменные окружения
config();

/**
 * Контейнер зависимостей приложения
 */
export class Container {
  private static instance: Container;
  private readonly services = new Map<string, unknown>();

  private constructor() {}

  /**
   * Получение singleton экземпляра контейнера
   */
  static getInstance(): Container {
    if (!Container.instance) {
      Container.instance = new Container();
    }
    return Container.instance;
  }

  /**
   * Инициализация всех зависимостей
   */
  async initialize(): Promise<void> {
    console.log("🔧 Initializing dependencies...");

    // Проверка переменных окружения
    this.validateEnv();

    // Проверка подключения к БД
    const dbConnected = await checkDatabaseConnection();
    if (!dbConnected) {
      throw new Error("Failed to connect to database");
    }
    console.log("✅ Database connected");

    // 1. Encryption Service
    const encryptionKey = process.env.ENCRYPTION_KEY!;
    const encryptionService = new EncryptionService(encryptionKey);
    this.services.set("encryptionService", encryptionService);

    // 2. Repositories
    const userRepository = new UserRepository(encryptionService);
    const filterRepository = new FilterRepository();
    const projectRepository = new ProjectRepository();
    const sentProjectRepository = new SentProjectRepository();
    const responseDraftRepository = new ResponseDraftRepository();

    this.services.set("userRepository", userRepository);
    this.services.set("filterRepository", filterRepository);
    this.services.set("projectRepository", projectRepository);
    this.services.set("sentProjectRepository", sentProjectRepository);
    this.services.set("responseDraftRepository", responseDraftRepository);

    // 3. Gemini Service
    const geminiApiKey = process.env.GEMINI_API_KEY!;
    const geminiService = new GeminiService(geminiApiKey);
    this.services.set("geminiService", geminiService);

    // 4. Bot (grammY)
    const telegramToken = process.env.TELEGRAM_BOT_TOKEN!;
    const bot = new Bot(telegramToken);
    this.services.set("bot", bot);

    // 5. Notification Service
    const notificationService = new NotificationService({ bot });
    this.services.set("notificationService", notificationService);

    // 6. Kwork Service Factory
    const kworkServiceFactory = async (userId: number): Promise<IKworkService> => {
      const user = await userRepository.findById(userId);
      
      if (!user?.kworkCredentials) {
        throw new Error(`User ${userId} has no Kwork credentials`);
      }

      const login = encryptionService.decrypt(user.kworkCredentials.encryptedLogin);
      const password = encryptionService.decrypt(user.kworkCredentials.encryptedPassword);

      const kworkService = new KworkService();
      await kworkService.authenticate(login, password);

      return kworkService;
    };
    this.services.set("kworkServiceFactory", kworkServiceFactory);

    // 7. Monitor Service
    const monitorService = new MonitorService(
      {
        intervalMinutes: parseInt(process.env.MONITOR_INTERVAL_MINUTES ?? "5"),
        batchSize: parseInt(process.env.MONITOR_BATCH_SIZE ?? "10"),
        enabled: true,
      },
      {
        userRepository,
        filterRepository,
        projectRepository,
        sentProjectRepository,
        kworkServiceFactory,
        notificationService,
      }
    );
    this.services.set("monitorService", monitorService);

    // 8. Bot Service
    const botService = new BotService(
      { token: telegramToken },
      {
        userRepository,
        filterRepository,
        projectRepository,
        sentProjectRepository,
        responseDraftRepository,
        kworkService: new KworkService(), // Temporary, will be replaced per-user
        geminiService,
        encryptionService,
      }
    );
    this.services.set("botService", botService);

    console.log("✅ All dependencies initialized");
  }

  /**
   * Получение сервиса по типу
   */
  get<T>(service: new (...args: unknown[]) => T): T {
    const instance = this.services.get(service.name);
    if (!instance) {
      throw new Error(`Service ${service.name} not found`);
    }
    return instance as T;
  }

  /**
   * Получение сервиса по имени
   */
  getByName<T>(name: string): T {
    const instance = this.services.get(name);
    if (!instance) {
      throw new Error(`Service ${name} not found`);
    }
    return instance as T;
  }

  /**
   * Проверка переменных окружения
   */
  private validateEnv(): void {
    const required = [
      "TELEGRAM_BOT_TOKEN",
      "GEMINI_API_KEY",
      "ENCRYPTION_KEY",
      "DATABASE_URL",
    ];

    const missing = required.filter((key) => !process.env[key]);

    if (missing.length > 0) {
      throw new Error(
        `Missing required environment variables: ${missing.join(", ")}`
      );
    }

    if (process.env.ENCRYPTION_KEY!.length < 32) {
      throw new Error("ENCRYPTION_KEY must be at least 32 characters");
    }
  }
}

// Экспорт singleton экземпляра
export const container = Container.getInstance();

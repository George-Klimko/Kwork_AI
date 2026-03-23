/**
 * Monitor Service Implementation
 * 
 * Сервис мониторинга биржи Kwork с использованием node-cron
 * Следует принципу Single Responsibility
 */

import cron from "node-cron";
import type {
  IMonitorService,
  IKworkService,
  INotificationService,
} from "../../domain/service-interfaces.js";
import type { User, Filter, Project } from "../../domain/entities.js";
import type {
  IUserRepository,
  IFilterRepository,
  IProjectRepository,
  ISentProjectRepository,
} from "../../domain/repository-interfaces.js";
import type { MonitorResult, MonitorError } from "../../domain/service-interfaces.js";

interface MonitorConfig {
  intervalMinutes: number;
  batchSize: number;
  enabled: boolean;
}

interface MonitorDependencies {
  userRepository: IUserRepository;
  filterRepository: IFilterRepository;
  projectRepository: IProjectRepository;
  sentProjectRepository: ISentProjectRepository;
  kworkServiceFactory: (userId: number) => Promise<IKworkService>;
  notificationService: INotificationService;
}

export class MonitorService implements IMonitorService {
  private readonly config: MonitorConfig;
  private readonly dependencies: MonitorDependencies;
  private cronJob: cron.ScheduledTask | null = null;
  private isRunningFlag = false;
  private currentCheckPromise: Promise<MonitorResult> | null = null;

  constructor(config: MonitorConfig, dependencies: MonitorDependencies) {
    this.config = config;
    this.dependencies = dependencies;
  }

  /**
   * Запуск мониторинга
   */
  async start(): Promise<void> {
    if (this.isRunningFlag) {
      console.warn("Monitor is already running");
      return;
    }

    if (!this.config.enabled) {
      console.log("Monitor is disabled in config");
      return;
    }

    this.isRunningFlag = true;

    // Создаём cron job
    const cronExpression = this.getCronExpression(this.config.intervalMinutes);
    this.cronJob = cron.schedule(cronExpression, () => {
      this.executeCheck();
    });

    console.log(`✅ Monitor started with interval ${this.config.intervalMinutes} minutes`);

    // Первый запуск сразу
    await this.executeCheck();
  }

  /**
   * Остановка мониторинга
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    if (this.cronJob) {
      this.cronJob.stop();
      this.cronJob = null;
    }

    this.isRunningFlag = false;
    console.log("⏹️ Monitor stopped");
  }

  /**
   * Проверка статуса
   */
  isRunning(): boolean {
    return this.isRunningFlag;
  }

  /**
   * Выполнение проверки биржи
   */
  private async executeCheck(): Promise<void> {
    if (this.currentCheckPromise) {
      console.log("⏳ Previous check still running, skipping...");
      return;
    }

    try {
      console.log(`🔍 Starting exchange check at ${new Date().toISOString()}`);
      this.currentCheckPromise = this.checkForNewProjects();
      const result = await this.currentCheckPromise;

      console.log(
        `✅ Check completed: ${result.newProjectsFound} projects found, ${result.usersNotified} users notified`
      );

      if (result.errors.length > 0) {
        console.warn(`⚠️ ${result.errors.length} errors during check`);
      }
    } catch (error) {
      console.error("❌ Monitor check failed:", error);
    } finally {
      this.currentCheckPromise = null;
    }
  }

  /**
   * Основная логика проверки новых проектов
   */
  async checkForNewProjects(): Promise<MonitorResult> {
    const result: MonitorResult = {
      checkedFilters: 0,
      newProjectsFound: 0,
      usersNotified: 0,
      errors: [],
    };

    // Получаем все активные фильтры
    const filters = await this.dependencies.filterRepository.findAllActive();
    result.checkedFilters = filters.length;

    // Группируем фильтры по пользователям
    const userFiltersMap = new Map<number, Filter[]>();
    for (const filter of filters) {
      const existing = userFiltersMap.get(filter.userId) ?? [];
      existing.push(filter);
      userFiltersMap.set(filter.userId, existing);
    }

    // Получаем всех активных пользователей
    const users = await this.dependencies.userRepository.findAll(true);

    // Проверяем для каждого пользователя
    for (const user of users) {
      if (!user.id) continue;

      const userFilters = userFiltersMap.get(user.id) ?? [];
      if (userFilters.length === 0) continue;

      try {
        await this.checkUserFilters(user, userFilters, result);
      } catch (error) {
        result.errors.push({
          filterId: 0,
          userId: user.id,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return result;
  }

  /**
   * Проверка фильтров пользователя
   */
  private async checkUserFilters(
    user: User,
    filters: Filter[],
    result: MonitorResult
  ): Promise<void> {
    if (!user.id) return;

    // Создаём Kwork сервис для пользователя
    const kworkService = await this.dependencies.kworkServiceFactory(user.id);

    for (const filter of filters) {
      try {
        // Получаем проекты из биржи
        const projects = await kworkService.getExchangeProjects({
          categories: filter.criteria.categories,
          budgetMin: filter.criteria.budgetMin ?? undefined,
          budgetMax: filter.criteria.budgetMax ?? undefined,
          limit: this.config.batchSize,
        });

        // Фильтруем проекты по критериям
        const matchedProjects = projects.filter((project) =>
          filter.matchesProject(project)
        );

        // Проверяем, не отправляли ли уже этот проект
        const newProjects: Project[] = [];
        for (const project of matchedProjects) {
          const existing = await this.dependencies.projectRepository.findByKworkId(
            project.kworkId
          );

          if (!existing) {
            newProjects.push(project);
            // Сохраняем проект в БД
            await this.dependencies.projectRepository.upsert(project);
          }
        }

        if (newProjects.length === 0) {
          // Обновляем время последней проверки
          await this.dependencies.filterRepository.updateLastCheck(
            filter.id!,
            new Date()
          );
          continue;
        }

        result.newProjectsFound += newProjects.length;

        // Отправляем уведомления
        for (const project of newProjects) {
          await this.dependencies.sentProjectRepository.create({
            userId: user.id,
            projectId: project.id!,
            filterId: filter.id ?? null,
          });

          await this.dependencies.notificationService.sendNewProjectAlert(
            user,
            project,
            filter
          );

          result.usersNotified++;
        }

        // Обновляем время последней проверки
        await this.dependencies.filterRepository.updateLastCheck(
          filter.id!,
          new Date()
        );

        // Небольшая задержка между запросами к API
        await this.sleep(200);
      } catch (error) {
        result.errors.push({
          filterId: filter.id!,
          userId: user.id,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  }

  /**
   * Получение cron выражения из интервала в минутах
   */
  private getCronExpression(minutes: number): string {
    // node-cron использует формат: second minute hour day month weekday
    if (minutes <= 0) minutes = 5;

    // Для простоты используем фиксированные минуты
    // В продакшене можно сделать более умное распределение
    return `0 */${minutes} * * * *`;
  }

  /**
   * Утилита для задержки
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

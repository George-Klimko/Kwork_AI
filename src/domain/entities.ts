/**
 * Domain Layer - Entities & Value Objects
 * 
 * Чистые бизнес-объекты без зависимостей от фреймворков и БД
 * Следуют принципу Single Responsibility
 */

import { z } from "zod";

// ============================================
// VALUE OBJECTS
// ============================================

/**
 * Value Object: Budget
 * Инкапсулирует логику работы с бюджетом
 */
export class Budget {
  constructor(
    public readonly amount: number | null,
    public readonly currency: string = "RUB",
    public readonly type: "fixed" | "hourly" = "fixed"
  ) {
    if (amount !== null && amount < 0) {
      throw new Error("Budget amount cannot be negative");
    }
  }

  get formatted(): string {
    if (this.amount === null) return "По договорённости";
    return `${this.amount.toLocaleString("ru-RU")} ${this.currency}`;
  }

  get hasBudget(): boolean {
    return this.amount !== null;
  }

  equals(other: Budget): boolean {
    return (
      this.amount === other.amount &&
      this.currency === other.currency &&
      this.type === other.type
    );
  }
}

/**
 * Value Object: Language
 */
export type Language = "ru" | "en" | "any";

export const LanguageSchema = z.enum(["ru", "en", "any"]);

/**
 * Value Object: FilterCriteria
 * Критерии поиска проектов
 */
export interface FilterCriteria {
  categories: number[];
  keywordsAny?: string[];
  keywordsAll?: string[];
  excludeWords?: string[];
  budgetMin?: number;
  budgetMax?: number;
  language: Language;
  onlyNew: boolean;
}

export const FilterCriteriaSchema = z.object({
  categories: z.array(z.number()).min(1, "Выберите хотя бы одну категорию"),
  keywordsAny: z.array(z.string()).optional(),
  keywordsAll: z.array(z.string()).optional(),
  excludeWords: z.array(z.string()).optional(),
  budgetMin: z.number().positive().optional(),
  budgetMax: z.number().positive().optional(),
  language: LanguageSchema.default("any"),
  onlyNew: z.boolean().default(true),
});

// ============================================
// ENTITIES
// ============================================

/**
 * Entity: User
 * Представляет пользователя бота
 */
export class User {
  constructor(
    public readonly id: number | null,
    public readonly telegramId: bigint,
    public readonly username: string | null,
    public readonly firstName: string | null,
    public readonly lastName: string | null,
    public readonly languageCode: string,
    public readonly kworkCredentials: KworkCredentials | null,
    public readonly isActive: boolean,
    public readonly createdAt: Date,
    public readonly updatedAt: Date
  ) {}

  get displayName(): string {
    if (this.username) return `@${this.username}`;
    if (this.firstName) {
      return this.lastName ? `${this.firstName} ${this.lastName}` : this.firstName;
    }
    return "Пользователь";
  }

  get hasKworkAccount(): boolean {
    return this.kworkCredentials !== null;
  }

  /**
   * Factory method для создания нового пользователя
   */
  static createNew(data: {
    telegramId: bigint;
    username?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    languageCode?: string;
  }): User {
    const now = new Date();
    return new User(
      null,
      data.telegramId,
      data.username ?? null,
      data.firstName ?? null,
      data.lastName ?? null,
      data.languageCode ?? "ru",
      null,
      true,
      now,
      now
    );
  }

  /**
   * Метод для обновления Kwork креденшалов
   */
  withKworkCredentials(credentials: KworkCredentials | null): User {
    return new User(
      this.id,
      this.telegramId,
      this.username,
      this.firstName,
      this.lastName,
      this.languageCode,
      credentials,
      this.isActive,
      this.createdAt,
      new Date()
    );
  }

  /**
   * Метод для активации/деактивации пользователя
   */
  withActiveStatus(isActive: boolean): User {
    return new User(
      this.id,
      this.telegramId,
      this.username,
      this.firstName,
      this.lastName,
      this.languageCode,
      this.kworkCredentials,
      isActive,
      this.createdAt,
      new Date()
    );
  }
}

/**
 * Value Object: KworkCredentials
 * Хранит зашифрованные учётные данные Kwork
 */
export class KworkCredentials {
  constructor(
    public readonly encryptedLogin: string,
    public readonly encryptedPassword: string,
    public readonly encryptedToken: string | null
  ) {}

  get hasToken(): boolean {
    return this.encryptedToken !== null;
  }
}

/**
 * Entity: Filter
 * Представляет фильтр поиска заказов
 */
export class Filter {
  constructor(
    public readonly id: number | null,
    public readonly userId: number,
    public readonly name: string,
    public readonly description: string | null,
    public readonly criteria: FilterCriteria,
    public readonly isActive: boolean,
    public readonly lastCheckAt: Date | null,
    public readonly createdAt: Date,
    public readonly updatedAt: Date
  ) {}

  /**
   * Проверка соответствия проекта фильтру
   */
  matchesProject(project: Project): boolean {
    // Проверка категории
    if (!this.criteria.categories.includes(project.categoryId)) {
      return false;
    }

    // Проверка бюджета
    if (this.criteria.budgetMin && project.budget.amount) {
      if (project.budget.amount < this.criteria.budgetMin) {
        return false;
      }
    }

    if (this.criteria.budgetMax && project.budget.amount) {
      if (project.budget.amount > this.criteria.budgetMax) {
        return false;
      }
    }

    // Проверка ключевых слов (любое из)
    if (this.criteria.keywordsAny && this.criteria.keywordsAny.length > 0) {
      const text = `${project.title} ${project.description}`.toLowerCase();
      const hasAnyKeyword = this.criteria.keywordsAny.some((keyword) =>
        text.includes(keyword.toLowerCase())
      );
      if (!hasAnyKeyword) {
        return false;
      }
    }

    // Проверка ключевых слов (все)
    if (this.criteria.keywordsAll && this.criteria.keywordsAll.length > 0) {
      const text = `${project.title} ${project.description}`.toLowerCase();
      const hasAllKeywords = this.criteria.keywordsAll.every((keyword) =>
        text.includes(keyword.toLowerCase())
      );
      if (!hasAllKeywords) {
        return false;
      }
    }

    // Проверка исключений
    if (this.criteria.excludeWords && this.criteria.excludeWords.length > 0) {
      const text = `${project.title} ${project.description}`.toLowerCase();
      const hasExcluded = this.criteria.excludeWords.some((word) =>
        text.includes(word.toLowerCase())
      );
      if (hasExcluded) {
        return false;
      }
    }

    // Проверка "только новые" (без откликов)
    if (this.criteria.onlyNew && project.responsesCount > 0) {
      return false;
    }

    return true;
  }

  /**
   * Factory method для создания нового фильтра
   */
  static createNew(data: {
    userId: number;
    name: string;
    description?: string | null;
    criteria: FilterCriteria;
  }): Filter {
    const now = new Date();
    return new Filter(
      null,
      data.userId,
      data.name,
      data.description ?? null,
      data.criteria,
      true,
      null,
      now,
      now
    );
  }

  /**
   * Метод для обновления фильтра
   */
  update(data: Partial<{
    name: string;
    description: string | null;
    criteria: FilterCriteria;
    isActive: boolean;
  }>): Filter {
    return new Filter(
      this.id,
      this.userId,
      data.name ?? this.name,
      data.description !== undefined ? data.description : this.description,
      data.criteria ?? this.criteria,
      data.isActive ?? this.isActive,
      this.lastCheckAt,
      this.createdAt,
      new Date()
    );
  }

  /**
   * Метод для обновления времени последней проверки
   */
  withLastCheckAt(lastCheckAt: Date): Filter {
    return new Filter(
      this.id,
      this.userId,
      this.name,
      this.description,
      this.criteria,
      this.isActive,
      lastCheckAt,
      this.createdAt,
      new Date()
    );
  }
}

/**
 * Entity: Project
 * Представляет проект с биржи Kwork
 */
export class Project {
  constructor(
    public readonly id: number | null,
    public readonly kworkId: number,
    public readonly title: string,
    public readonly description: string,
    public readonly budget: Budget,
    public readonly categoryId: number,
    public readonly categoryName: string,
    public readonly customerLogin: string | null,
    public readonly customerRating: number | null,
    public readonly responsesCount: number,
    public readonly viewsCount: number,
    public readonly publishedAt: Date,
    public readonly url: string,
    public readonly createdAt: Date
  ) {}

  get ageInMinutes(): number {
    const now = new Date();
    const diff = now.getTime() - this.publishedAt.getTime();
    return Math.floor(diff / 60000);
  }

  get isNew(): boolean {
    return this.ageInMinutes < 30; // Новый если меньше 30 минут
  }

  get hasCustomerInfo(): boolean {
    return this.customerLogin !== null;
  }

  /**
   * Factory method для создания проекта из данных Kwork API
   */
  static fromKworkData(data: {
    id: number;
    title: string;
    description: string;
    budget: number | null;
    budget_type?: string;
    category_id: number;
    category_name: string;
    customer_login?: string;
    customer_rating?: number;
    responses_count: number;
    views_count?: number;
    published_at: string | Date;
  }): Project {
    return new Project(
      null,
      data.id,
      data.title,
      data.description,
      new Budget(
        data.budget,
        "RUB",
        (data.budget_type as "fixed" | "hourly") ?? "fixed"
      ),
      data.category_id,
      data.category_name,
      data.customer_login ?? null,
      data.customer_rating ?? null,
      data.responses_count,
      data.views_count ?? 0,
      new Date(data.published_at),
      `https://kwork.ru/exchange/projects/${data.id}`,
      new Date()
    );
  }
}

/**
 * Entity: ResponseDraft
 * Черновик отклика для генерации через Gemini
 */
export class ResponseDraft {
  constructor(
    public readonly id: number | null,
    public readonly userId: number,
    public readonly projectId: number | null,
    public readonly kworkId: number | null,
    public readonly content: string,
    public readonly messageId: bigint,
    public readonly chatId: bigint,
    public readonly variations: number,
    public readonly lastPrompt: string | null,
    public readonly createdAt: Date,
    public readonly updatedAt: Date
  ) {}

  get variationCount(): number {
    return this.variations;
  }

  /**
   * Factory method для создания нового черновика
   */
  static createNew(data: {
    userId: number;
    projectId?: number | null;
    kworkId?: number | null;
    content: string;
    messageId: bigint;
    chatId: bigint;
  }): ResponseDraft {
    const now = new Date();
    return new ResponseDraft(
      null,
      data.userId,
      data.projectId ?? null,
      data.kworkId ?? null,
      data.content,
      data.messageId,
      data.chatId,
      0,
      null,
      now,
      now
    );
  }

  /**
   * Метод для обновления контента (перегенерация)
   */
  withNewContent(content: string, prompt: string | null): ResponseDraft {
    return new ResponseDraft(
      this.id,
      this.userId,
      this.projectId,
      this.kworkId,
      content,
      this.messageId,
      this.chatId,
      this.variations + 1,
      prompt,
      this.createdAt,
      new Date()
    );
  }
}

// ============================================
// CATEGORY CONSTANTS
// ============================================

export const KWORK_CATEGORIES = {
  DESIGN: { id: 1, name: "Design", ru: "Дизайн" },
  DEVELOPMENT: { id: 2, name: "Development & IT", ru: "Разработка и IT" },
  WRITING: { id: 3, name: "Writing & Translations", ru: "Тексты и переводы" },
  SEO: { id: 4, name: "SEO & Web Traffic", ru: "SEO и трафик" },
  MARKETING: { id: 5, name: "Digital Marketing & SMM", ru: "Маркетинг и SMM" },
  AUDIO_VIDEO: { id: 6, name: "Audio & Video", ru: "Аудио и видео" },
  BUSINESS: { id: 7, name: "Business & Lifestyle", ru: "Бизнес и лайфстайл" },
} as const;

export type KworkCategory = typeof KWORK_CATEGORIES[keyof typeof KWORK_CATEGORIES];

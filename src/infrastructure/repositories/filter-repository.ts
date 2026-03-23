/**
 * Filter Repository Implementation
 * 
 * Реализация репозитория фильтров с использованием Prisma
 * Следует принципу Single Responsibility
 */

import { Filter, type FilterCriteria } from "../../domain/entities.js";
import type { IFilterRepository } from "../../domain/repository-interfaces.js";
import { prisma } from "../database/prisma.js";

export class FilterRepository implements IFilterRepository {
  /**
   * Найти фильтр по ID
   */
  async findById(id: number): Promise<Filter | null> {
    const record = await prisma.filter.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!record) return null;

    return this.toDomain(record);
  }

  /**
   * Найти фильтры пользователя
   */
  async findByUserId(userId: number, activeOnly = false): Promise<Filter[]> {
    const records = await prisma.filter.findMany({
      where: {
        userId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    return records.map((record) => this.toDomain(record));
  }

  /**
   * Найти все активные фильтры
   */
  async findAllActive(): Promise<Filter[]> {
    const records = await prisma.filter.findMany({
      where: { isActive: true },
      include: { user: true },
      orderBy: { createdAt: "desc" },
    });

    return records.map((record) => this.toDomain(record));
  }

  /**
   * Создать новый фильтр
   */
  async create(filter: Filter): Promise<Filter> {
    const record = await prisma.filter.create({
      data: {
        userId: filter.userId,
        name: filter.name,
        description: filter.description,
        categories: JSON.stringify(filter.criteria.categories),
        keywordsAny: filter.criteria.keywordsAny
          ? JSON.stringify(filter.criteria.keywordsAny)
          : null,
        keywordsAll: filter.criteria.keywordsAll
          ? JSON.stringify(filter.criteria.keywordsAll)
          : null,
        excludeWords: filter.criteria.excludeWords
          ? JSON.stringify(filter.criteria.excludeWords)
          : null,
        budgetMin: filter.criteria.budgetMin ?? null,
        budgetMax: filter.criteria.budgetMax ?? null,
        language: filter.criteria.language,
        onlyNew: filter.criteria.onlyNew,
        isActive: filter.isActive,
      },
    });

    return this.toDomain(record);
  }

  /**
   * Обновить фильтр
   */
  async update(filter: Filter): Promise<Filter> {
    if (!filter.id) {
      throw new Error("Cannot update filter without ID");
    }

    const record = await prisma.filter.update({
      where: { id: filter.id },
      data: {
        name: filter.name,
        description: filter.description,
        categories: JSON.stringify(filter.criteria.categories),
        keywordsAny: filter.criteria.keywordsAny
          ? JSON.stringify(filter.criteria.keywordsAny)
          : null,
        keywordsAll: filter.criteria.keywordsAll
          ? JSON.stringify(filter.criteria.keywordsAll)
          : null,
        excludeWords: filter.criteria.excludeWords
          ? JSON.stringify(filter.criteria.excludeWords)
          : null,
        budgetMin: filter.criteria.budgetMin ?? null,
        budgetMax: filter.criteria.budgetMax ?? null,
        language: filter.criteria.language,
        onlyNew: filter.criteria.onlyNew,
        isActive: filter.isActive,
      },
    });

    return this.toDomain(record);
  }

  /**
   * Удалить фильтр
   */
  async delete(id: number): Promise<void> {
    await prisma.filter.delete({
      where: { id },
    });
  }

  /**
   * Обновить время последней проверки
   */
  async updateLastCheck(id: number, lastCheckAt: Date): Promise<void> {
    await prisma.filter.update({
      where: { id },
      data: { lastCheckAt },
    });
  }

  /**
   * Маппинг из Prisma Record в Domain Entity
   */
  private toDomain(record: PrismaFilterRecord): Filter {
    const categories = this.parseJson<number[]>(record.categories) ?? [];
    const criteria: FilterCriteria = {
      categories,
      keywordsAny: this.parseJson<string[]>(record.keywordsAny),
      keywordsAll: this.parseJson<string[]>(record.keywordsAll),
      excludeWords: this.parseJson<string[]>(record.excludeWords),
      budgetMin: record.budgetMin ?? undefined,
      budgetMax: record.budgetMax ?? undefined,
      language: record.language as "ru" | "en" | "any",
      onlyNew: record.onlyNew,
    };

    return new Filter(
      record.id,
      record.userId,
      record.name,
      record.description,
      criteria,
      record.isActive,
      record.lastCheckAt,
      record.createdAt,
      record.updatedAt
    );
  }

  /**
   * Парсинг JSON с обработкой ошибок
   */
  private parseJson<T>(value: string | null): T | undefined {
    if (!value) return undefined;
    try {
      return JSON.parse(value) as T;
    } catch {
      return undefined;
    }
  }
}

type PrismaFilterRecord = Awaited<ReturnType<typeof prisma.filter.findUnique>> & {
  id: number;
  categories: string;
};

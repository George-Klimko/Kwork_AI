/**
 * Project Repository Implementation
 * 
 * Реализация репозитория проектов с использованием Prisma
 * Следует принципу Single Responsibility
 */

import { Project } from "../../domain/entities.js";
import type { IProjectRepository } from "../../domain/repository-interfaces.js";
import { prisma } from "../database/prisma.js";

export class ProjectRepository implements IProjectRepository {
  /**
   * Найти проект по ID
   */
  async findById(id: number): Promise<Project | null> {
    const record = await prisma.project.findUnique({
      where: { id },
    });

    if (!record) return null;

    return this.toDomain(record);
  }

  /**
   * Найти проект по Kwork ID
   */
  async findByKworkId(kworkId: number): Promise<Project | null> {
    const record = await prisma.project.findUnique({
      where: { kworkId },
    });

    if (!record) return null;

    return this.toDomain(record);
  }

  /**
   * Найти последние проекты
   */
  async findRecent(limit = 50): Promise<Project[]> {
    const records = await prisma.project.findMany({
      take: limit,
      orderBy: { publishedAt: "desc" },
    });

    return records.map((record) => this.toDomain(record));
  }

  /**
   * Создать новый проект
   */
  async create(project: Project): Promise<Project> {
    const record = await prisma.project.create({
      data: {
        kworkId: project.kworkId,
        title: project.title,
        description: project.description,
        budget: project.budget.amount,
        budgetType: project.budget.type,
        categoryId: project.categoryId,
        categoryName: project.categoryName,
        customerLogin: project.customerLogin,
        customerRating: project.customerRating,
        responsesCount: project.responsesCount,
        viewsCount: project.viewsCount,
        publishedAt: project.publishedAt,
        url: project.url,
      },
    });

    return this.toDomain(record);
  }

  /**
   * Создать или обновить проект (upsert)
   */
  async upsert(project: Project): Promise<Project> {
    const record = await prisma.project.upsert({
      where: { kworkId: project.kworkId },
      update: {
        title: project.title,
        description: project.description,
        budget: project.budget.amount,
        budgetType: project.budget.type,
        categoryId: project.categoryId,
        categoryName: project.categoryName,
        customerLogin: project.customerLogin,
        customerRating: project.customerRating,
        responsesCount: project.responsesCount,
        viewsCount: project.viewsCount,
        publishedAt: project.publishedAt,
        url: project.url,
      },
      create: {
        kworkId: project.kworkId,
        title: project.title,
        description: project.description,
        budget: project.budget.amount,
        budgetType: project.budget.type,
        categoryId: project.categoryId,
        categoryName: project.categoryName,
        customerLogin: project.customerLogin,
        customerRating: project.customerRating,
        responsesCount: project.responsesCount,
        viewsCount: project.viewsCount,
        publishedAt: project.publishedAt,
        url: project.url,
      },
    });

    return this.toDomain(record);
  }

  /**
   * Маппинг из Prisma Record в Domain Entity
   */
  private toDomain(record: PrismaProjectRecord): Project {
    return Project.fromKworkData({
      id: record.kworkId,
      title: record.title,
      description: record.description,
      budget: record.budget,
      budget_type: record.budgetType as "fixed" | "hourly",
      category_id: record.categoryId,
      category_name: record.categoryName,
      customer_login: record.customerLogin ?? undefined,
      customer_rating: record.customerRating ?? undefined,
      responses_count: record.responsesCount,
      views_count: record.viewsCount,
      published_at: record.publishedAt,
    });
  }
}

type PrismaProjectRecord = Awaited<ReturnType<typeof prisma.project.findUnique>> & {
  id: number;
  kworkId: number;
};

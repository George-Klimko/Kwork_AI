/**
 * Sent Project Repository Implementation
 * 
 * Реализация репозитория отправленных проектов
 * Следует принципу Single Responsibility
 */

import type {
  ISentProjectRepository,
  SentProjectRecord,
  SentProjectCreateData,
} from "../../domain/repository-interfaces.js";
import { prisma } from "../database/prisma.js";

export class SentProjectRepository implements ISentProjectRepository {
  /**
   * Найти непрочитанные проекты пользователя
   */
  async findUnreadByUserId(userId: number): Promise<SentProjectRecord[]> {
    const records = await prisma.sentProject.findMany({
      where: {
        userId,
        isRead: false,
      },
      include: {
        project: true,
      },
      orderBy: { sentAt: "desc" },
    });

    return records.map((record) => this.toDomain(record));
  }

  /**
   * Отметить проект как прочитанный
   */
  async markAsRead(userId: number, projectId: number): Promise<void> {
    await prisma.sentProject.updateMany({
      where: {
        userId,
        projectId,
      },
      data: { isRead: true },
    });
  }

  /**
   * Отметить проект как откликнутый
   */
  async markAsResponded(userId: number, projectId: number): Promise<void> {
    await prisma.sentProject.updateMany({
      where: {
        userId,
        projectId,
      },
      data: { isResponded: true },
    });
  }

  /**
   * Создать запись об отправленном проекте
   */
  async create(data: SentProjectCreateData): Promise<SentProjectRecord> {
    const record = await prisma.sentProject.create({
      data: {
        userId: data.userId,
        projectId: data.projectId,
        filterId: data.filterId ?? null,
      },
      include: {
        project: true,
      },
    });

    return this.toDomain(record);
  }

  /**
   * Маппинг из Prisma Record в Domain Record
   */
  private toDomain(record: PrismaSentProjectRecord): SentProjectRecord {
    return {
      id: record.id,
      userId: record.userId,
      projectId: record.projectId,
      filterId: record.filterId,
      sentAt: record.sentAt,
      isRead: record.isRead,
      isResponded: record.isResponded,
    };
  }
}

type PrismaSentProjectRecord = Awaited<ReturnType<typeof prisma.sentProject.findUnique>> & {
  id: number;
};

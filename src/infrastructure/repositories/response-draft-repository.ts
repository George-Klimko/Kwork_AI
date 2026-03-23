/**
 * Response Draft Repository Implementation
 * 
 * Реализация репозитория черновиков откликов
 * Следует принципу Single Responsibility
 */

import { ResponseDraft } from "../../domain/entities.js";
import type { IResponseDraftRepository } from "../../domain/repository-interfaces.js";
import { prisma } from "../database/prisma.js";

export class ResponseDraftRepository implements IResponseDraftRepository {
  /**
   * Найти черновик по ID
   */
  async findById(id: number): Promise<ResponseDraft | null> {
    const record = await prisma.responseDraft.findUnique({
      where: { id },
    });

    if (!record) return null;

    return this.toDomain(record);
  }

  /**
   * Найти черновик по ID сообщения Telegram
   */
  async findByMessageId(messageId: bigint): Promise<ResponseDraft | null> {
    const record = await prisma.responseDraft.findFirst({
      where: { messageId },
    });

    if (!record) return null;

    return this.toDomain(record);
  }

  /**
   * Найти черновики пользователя
   */
  async findByUserId(userId: number): Promise<ResponseDraft[]> {
    const records = await prisma.responseDraft.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    return records.map((record) => this.toDomain(record));
  }

  /**
   * Создать новый черновик
   */
  async create(draft: ResponseDraft): Promise<ResponseDraft> {
    const record = await prisma.responseDraft.create({
      data: {
        userId: draft.userId,
        projectId: draft.projectId,
        kworkId: draft.kworkId,
        content: draft.content,
        messageId: draft.messageId,
        chatId: draft.chatId,
        variations: draft.variations,
        lastPrompt: draft.lastPrompt,
      },
    });

    return this.toDomain(record);
  }

  /**
   * Обновить черновик
   */
  async update(draft: ResponseDraft): Promise<ResponseDraft> {
    if (!draft.id) {
      throw new Error("Cannot update draft without ID");
    }

    const record = await prisma.responseDraft.update({
      where: { id: draft.id },
      data: {
        content: draft.content,
        variations: draft.variations,
        lastPrompt: draft.lastPrompt,
      },
    });

    return this.toDomain(record);
  }

  /**
   * Удалить черновик
   */
  async delete(id: number): Promise<void> {
    await prisma.responseDraft.delete({
      where: { id },
    });
  }

  /**
   * Маппинг из Prisma Record в Domain Entity
   */
  private toDomain(record: PrismaResponseDraftRecord): ResponseDraft {
    return new ResponseDraft(
      record.id,
      record.userId,
      record.projectId,
      record.kworkId,
      record.content,
      record.messageId,
      record.chatId,
      record.variations,
      record.lastPrompt,
      record.createdAt,
      record.updatedAt
    );
  }
}

type PrismaResponseDraftRecord = Awaited<ReturnType<typeof prisma.responseDraft.findUnique>> & {
  id: number;
};

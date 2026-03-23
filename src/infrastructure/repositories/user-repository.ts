/**
 * User Repository Implementation
 * 
 * Реализация репозитория пользователей с использованием Prisma
 * Следует принципу Single Responsibility
 */

import { User, KworkCredentials } from "../../domain/entities.js";
import type { IUserRepository } from "../../domain/repository-interfaces.js";
import type { IEncryptionService } from "../../domain/service-interfaces.js";
import { prisma } from "../database/prisma.js";

export class UserRepository implements IUserRepository {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  constructor(private readonly encryptionService: IEncryptionService) {}

  /**
   * Найти пользователя по ID
   */
  async findById(id: number): Promise<User | null> {
    const record = await prisma.user.findUnique({
      where: { id },
    });

    if (!record) return null;

    return this.toDomain(record);
  }

  /**
   * Найти пользователя по Telegram ID
   */
  async findByTelegramId(telegramId: bigint): Promise<User | null> {
    const record = await prisma.user.findUnique({
      where: { telegramId },
    });

    if (!record) return null;

    return this.toDomain(record);
  }

  /**
   * Найти всех пользователей
   */
  async findAll(activeOnly = false): Promise<User[]> {
    const records = await prisma.user.findMany({
      where: activeOnly ? { isActive: true } : {},
      orderBy: { createdAt: "desc" },
    });

    return records.map((record) => this.toDomain(record));
  }

  /**
   * Создать нового пользователя
   */
  async create(user: User): Promise<User> {
    const record = await prisma.user.create({
      data: {
        telegramId: user.telegramId,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        languageCode: user.languageCode,
        isActive: user.isActive,
      },
    });

    return this.toDomain(record);
  }

  /**
   * Обновить пользователя
   */
  async update(user: User): Promise<User> {
    if (!user.id) {
      throw new Error("Cannot update user without ID");
    }

    const record = await prisma.user.update({
      where: { id: user.id },
      data: {
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        languageCode: user.languageCode,
        isActive: user.isActive,
        kworkLogin: user.kworkCredentials?.encryptedLogin ?? null,
        kworkPassword: user.kworkCredentials?.encryptedPassword ?? null,
        kworkToken: user.kworkCredentials?.encryptedToken ?? null,
      },
    });

    return this.toDomain(record);
  }

  /**
   * Удалить пользователя
   */
  async delete(id: number): Promise<void> {
    await prisma.user.delete({
      where: { id },
    });
  }

  /**
   * Маппинг из Prisma Record в Domain Entity
   */
  private toDomain(record: PrismaUserRecord): User {
    const kworkCredentials =
      record.kworkLogin && record.kworkPassword
        ? new KworkCredentials(
            record.kworkLogin,
            record.kworkPassword,
            record.kworkToken ?? null
          )
        : null;

    return new User(
      record.id,
      record.telegramId,
      record.username,
      record.firstName,
      record.lastName,
      record.languageCode,
      kworkCredentials,
      record.isActive,
      record.createdAt,
      record.updatedAt
    );
  }
}

type PrismaUserRecord = Awaited<ReturnType<typeof prisma.user.findUnique>> & {
  id: number;
  telegramId: bigint;
};

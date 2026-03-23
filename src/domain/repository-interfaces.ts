/**
 * Repository Interfaces (Repository Pattern)
 * 
 * Определяют контракты для доступа к данным
 * Следуют принципу Dependency Inversion (DIP)
 */

import type { User, Filter, Project, ResponseDraft } from "./entities.js";

/**
 * Interface: UserRepository
 * Контракт для репозитория пользователей
 */
export interface IUserRepository {
  findById(id: number): Promise<User | null>;
  findByTelegramId(telegramId: bigint): Promise<User | null>;
  findAll(activeOnly?: boolean): Promise<User[]>;
  create(user: User): Promise<User>;
  update(user: User): Promise<User>;
  delete(id: number): Promise<void>;
}

/**
 * Interface: FilterRepository
 * Контракт для репозитория фильтров
 */
export interface IFilterRepository {
  findById(id: number): Promise<Filter | null>;
  findByUserId(userId: number, activeOnly?: boolean): Promise<Filter[]>;
  findAllActive(): Promise<Filter[]>;
  create(filter: Filter): Promise<Filter>;
  update(filter: Filter): Promise<Filter>;
  delete(id: number): Promise<void>;
  updateLastCheck(id: number, lastCheckAt: Date): Promise<void>;
}

/**
 * Interface: ProjectRepository
 * Контракт для репозитория проектов
 */
export interface IProjectRepository {
  findById(id: number): Promise<Project | null>;
  findByKworkId(kworkId: number): Promise<Project | null>;
  findRecent(limit?: number): Promise<Project[]>;
  create(project: Project): Promise<Project>;
  upsert(project: Project): Promise<Project>;
}

/**
 * Interface: SentProjectRepository
 * Контракт для репозитория отправленных проектов
 */
export interface ISentProjectRepository {
  findUnreadByUserId(userId: number): Promise<SentProjectRecord[]>;
  markAsRead(userId: number, projectId: number): Promise<void>;
  markAsResponded(userId: number, projectId: number): Promise<void>;
  create(data: SentProjectCreateData): Promise<SentProjectRecord>;
}

export interface SentProjectRecord {
  id: number;
  userId: number;
  projectId: number;
  filterId: number | null;
  sentAt: Date;
  isRead: boolean;
  isResponded: boolean;
}

export interface SentProjectCreateData {
  userId: number;
  projectId: number;
  filterId?: number | null;
}

/**
 * Interface: ResponseDraftRepository
 * Контракт для репозитория черновиков откликов
 */
export interface IResponseDraftRepository {
  findById(id: number): Promise<ResponseDraft | null>;
  findByMessageId(messageId: bigint): Promise<ResponseDraft | null>;
  findByUserId(userId: number): Promise<ResponseDraft[]>;
  create(draft: ResponseDraft): Promise<ResponseDraft>;
  update(draft: ResponseDraft): Promise<ResponseDraft>;
  delete(id: number): Promise<void>;
}

/**
 * Interface: AuditLogRepository
 * Контракт для репозитория логов
 */
export interface IAuditLogRepository {
  create(data: AuditLogCreateData): Promise<void>;
}

export interface AuditLogCreateData {
  userId?: number;
  action: string;
  entityType?: string;
  entityId?: number;
  details?: string;
}

/**
 * Interface: UnitOfWork
 * Контракт для транзакций (Unit of Work pattern)
 */
export interface IUnitOfWork {
  execute<T>(operation: () => Promise<T>): Promise<T>;
}

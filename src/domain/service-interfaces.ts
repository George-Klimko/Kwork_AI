/**
 * Service Interfaces
 * 
 * Определяют контракты для бизнес-сервисов
 * Следуют принципу Interface Segregation (ISP)
 */

import type { User, Filter, Project, ResponseDraft } from "./entities.js";

/**
 * Interface: EncryptionService
 * Контракт для сервиса шифрования
 */
export interface IEncryptionService {
  encrypt(plainText: string): string;
  decrypt(cipherText: string): string;
}

/**
 * Interface: KworkService
 * Контракт для сервиса работы с Kwork API
 */
export interface IKworkService {
  authenticate(login: string, password: string, twoFACode?: string): Promise<KworkAuthResult>;
  getExchangeProjects(filters?: ExchangeFilters): Promise<Project[]>;
  getProjectDetails(projectId: number): Promise<Project>;
  submitProposal(projectId: number, text: string, price?: number): Promise<ProposalResult>;
  getProfile(): Promise<KworkProfile>;
}

export interface KworkAuthResult {
  success: boolean;
  token?: string;
  error?: string;
}

export interface ExchangeFilters {
  categories?: number[];
  keyword?: string;
  budgetMin?: number;
  budgetMax?: number;
  limit?: number;
}

export interface ProposalResult {
  success: boolean;
  error?: string;
}

export interface KworkProfile {
  username: string;
  balance: number;
  rating: number;
  freeAmount: number;
}

/**
 * Interface: GeminiService
 * Контракт для сервиса генерации откликов через Gemini
 */
export interface IGeminiService {
  generateResponse(context: ResponseGenerationContext): Promise<string>;
  regenerateResponse(context: ResponseGenerationContext, previousResponse: string, changes: string): Promise<string>;
}

export interface ResponseGenerationContext {
  project: Project;
  userSkills?: string[];
  tone?: "formal" | "friendly" | "professional";
  additionalInfo?: string;
}

/**
 * Interface: MonitorService
 * Контракт для сервиса мониторинга биржи
 */
export interface IMonitorService {
  start(): Promise<void>;
  stop(): Promise<void>;
  isRunning(): boolean;
  checkForNewProjects(): Promise<MonitorResult>;
}

export interface MonitorResult {
  checkedFilters: number;
  newProjectsFound: number;
  usersNotified: number;
  errors: MonitorError[];
}

export interface MonitorError {
  filterId: number;
  userId: number;
  error: string;
}

/**
 * Interface: NotificationService
 * Контракт для сервиса уведомлений
 */
export interface INotificationService {
  sendNewProjectAlert(user: User, project: Project, filter: Filter): Promise<void>;
  sendErrorResponse(user: User, error: string): Promise<void>;
}

/**
 * Interface: ResponseGeneratorService
 * Контракт для сервиса генерации откликов (Application Service)
 */
export interface IResponseGeneratorService {
  generateInitialResponse(userId: number, project: Project): Promise<ResponseDraft>;
  regenerateWithChanges(draftId: number, changes: string): Promise<ResponseDraft>;
  submitResponse(draftId: number): Promise<SubmitResult>;
}

export interface SubmitResult {
  success: boolean;
  error?: string;
}

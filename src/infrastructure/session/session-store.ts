/**
 * Session State Management
 * 
 * Управление состоянием диалога пользователя (State Machine)
 * Следует принципу Single Responsibility
 */

import type { FilterCriteria } from "../../domain/entities.js";

/**
 * Типы состояний диалога
 */
export type DialogStateType =
  | "IDLE"
  | "CREATING_FILTER_NAME"
  | "CREATING_FILTER_CATEGORIES"
  | "CREATING_FILTER_KEYWORDS_ANY"
  | "CREATING_FILTER_KEYWORDS_ALL"
  | "CREATING_FILTER_EXCLUDE"
  | "CREATING_FILTER_BUDGET_MIN"
  | "CREATING_FILTER_BUDGET_MAX"
  | "CREATING_FILTER_LANGUAGE"
  | "CREATING_FILTER_ONLY_NEW"
  | "REGENERATING_RESPONSE"
  | "CONNECTING_KWORK";

/**
 * Данные состояния диалога
 */
export interface DialogState {
  type: DialogStateType;
  createdAt: number;
  data: Record<string, unknown>;
}

/**
 * Данные для создания фильтра
 */
export interface FilterCreationData {
  name?: string;
  description?: string;
  categories: number[];
  keywordsAny?: string[];
  keywordsAll?: string[];
  excludeWords?: string[];
  budgetMin?: number;
  budgetMax?: number;
  language: "ru" | "en" | "any";
  onlyNew: boolean;
}

/**
 * In-memory хранилище состояний с TTL
 * В продакшене заменить на Redis
 */
class SessionStore {
  private store = new Map<string, { state: DialogState; expiresAt: number }>();
  private readonly ttlMs: number;

  constructor(ttlMinutes = 30) {
    this.ttlMs = ttlMinutes * 60 * 1000;
    
    // Очистка просроченных сессий каждые 5 минут
    setInterval(() => this.cleanup(), 5 * 60 * 1000);
  }

  /**
   * Получить состояние пользователя
   */
  getState(userId: string): DialogState | null {
    const entry = this.store.get(userId);
    
    if (!entry) return null;
    
    if (Date.now() > entry.expiresAt) {
      this.store.delete(userId);
      return null;
    }
    
    return entry.state;
  }

  /**
   * Установить состояние пользователя
   */
  setState(userId: string, state: DialogState): void {
    this.store.set(userId, {
      state,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  /**
   * Удалить состояние пользователя
   */
  deleteState(userId: string): void {
    this.store.delete(userId);
  }

  /**
   * Очистить просроченные сессии
   */
  private cleanup(): void {
    const now = Date.now();
    for (const [userId, entry] of this.store.entries()) {
      if (now > entry.expiresAt) {
        this.store.delete(userId);
      }
    }
  }

  /**
   * Получить данные создания фильтра
   */
  getFilterData(userId: string): FilterCreationData | null {
    const state = this.getState(userId);
    if (!state || state.type !== "CREATING_FILTER_NAME") return null;
    
    return state.data.filterData as FilterCreationData | null;
  }

  /**
   * Инициализировать данные создания фильтра
   */
  initFilterData(userId: string): void {
    const state: DialogState = {
      type: "CREATING_FILTER_NAME",
      createdAt: Date.now(),
      data: {
        filterData: this.getDefaultFilterData(),
      },
    };
    this.setState(userId, state);
  }

  /**
   * Обновить данные фильтра
   */
  updateFilterData(userId: string, updates: Partial<FilterCreationData>): void {
    const state = this.getState(userId);
    if (!state) return;

    const filterData = state.data.filterData as FilterCreationData;
    state.data.filterData = { ...filterData, ...updates };
    this.setState(userId, state);
  }

  /**
   * Получить текущие данные фильтра
   */
  getCurrentFilterData(userId: string): FilterCreationData | null {
    const state = this.getState(userId);
    if (!state) return null;
    return state.data.filterData as FilterCreationData | null;
  }

  /**
   * Default данные для фильтра
   */
  private getDefaultFilterData(): FilterCreationData {
    return {
      categories: [],
      language: "any",
      onlyNew: true,
    };
  }
}

// Singleton экземпляр
export const sessionStore = new SessionStore(30);

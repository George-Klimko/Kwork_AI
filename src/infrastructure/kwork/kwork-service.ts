/**
 * Kwork Service Implementation
 * 
 * Сервис для работы с Kwork API
 * Следует принципу Single Responsibility
 */

import Kwork from "kwork-api";
import type {
  IKworkService,
  KworkAuthResult,
  ExchangeFilters,
  ProposalResult,
  KworkProfile,
} from "../../domain/service-interfaces.js";
import { Project } from "../../domain/entities.js";

export class KworkService implements IKworkService {
  private client: any | null = null;

  /**
   * Аутентификация на Kwork
   */
  async authenticate(
    login: string,
    password: string,
    twoFACode?: string
  ): Promise<KworkAuthResult> {
    try {
      this.client = new (Kwork as any)(
        login,
        password,
        twoFACode ?? "0000"
      );

      // Проверка авторизации
      const profile = await this.client.getMe();

      if (!profile) {
        return {
          success: false,
          error: "Не удалось авторизоваться. Проверьте логин и пароль.",
        };
      }

      return {
        success: true,
        token: "authenticated", // kwork-api не возвращает токен явно
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Неизвестная ошибка";
      
      if (errorMessage.includes("робот") || errorMessage.includes("captcha")) {
        return {
          success: false,
          error: "Kwork требует проверку на бота. Попробуйте позже или используйте прокси.",
        };
      }

      return {
        success: false,
        error: `Ошибка авторизации: ${errorMessage}`,
      };
    }
  }

  /**
   * Получить проекты с биржи
   */
  async getExchangeProjects(filters?: ExchangeFilters): Promise<Project[]> {
    if (!this.client) {
      throw new Error("Kwork client not initialized. Call authenticate first.");
    }

    try {
      // Получаем проекты из категорий
      const categories = filters?.categories ?? [];
      const projects: Project[] = [];

      for (const categoryId of categories) {
        const categoryProjects = await this.client.getExchange(categoryId);

        if (categoryProjects && Array.isArray(categoryProjects)) {
          for (const projectData of categoryProjects) {
            // Фильтрация по ключевым словам
            if (filters?.keyword) {
              const text = `${projectData.title} ${projectData.description}`.toLowerCase();
              if (!text.includes(filters.keyword.toLowerCase())) {
                continue;
              }
            }

            // Фильтрация по бюджету
            if (filters?.budgetMin && projectData.budget < filters.budgetMin) {
              continue;
            }
            if (filters?.budgetMax && projectData.budget > filters.budgetMax) {
              continue;
            }

            const project = Project.fromKworkData({
              id: projectData.id,
              title: projectData.title,
              description: projectData.description || "",
              budget: projectData.budget ?? null,
              category_id: categoryId,
              category_name: this.getCategoryName(categoryId),
              customer_login: projectData.customer?.login,
              customer_rating: projectData.customer?.rating,
              responses_count: projectData.responses_count ?? 0,
              views_count: projectData.views_count ?? 0,
              published_at: projectData.created_at || new Date().toISOString(),
            });

            projects.push(project);
          }
        }
      }

      // Сортировка по дате публикации (новые сначала)
      projects.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

      // Ограничение количества
      if (filters?.limit) {
        return projects.slice(0, filters.limit);
      }

      return projects;
    } catch (error) {
      console.error("Error fetching exchange projects:", error);
      throw new Error(`Failed to fetch projects: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }

  /**
   * Получить детали проекта
   */
  async getProjectDetails(projectId: number): Promise<Project> {
    if (!this.client) {
      throw new Error("Kwork client not initialized");
    }

    try {
      const projectData = await this.client.getProject(projectId);

      if (!projectData) {
        throw new Error("Project not found");
      }

      return Project.fromKworkData({
        id: projectData.id,
        title: projectData.title,
        description: projectData.description || "",
        budget: projectData.budget ?? null,
        category_id: projectData.category_id,
        category_name: this.getCategoryName(projectData.category_id),
        customer_login: projectData.customer?.login,
        customer_rating: projectData.customer?.rating,
        responses_count: projectData.responses_count ?? 0,
        views_count: projectData.views_count ?? 0,
        published_at: projectData.created_at || new Date().toISOString(),
      });
    } catch (error) {
      throw new Error(`Failed to get project details: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }

  /**
   * Подать предложение на проект
   */
  async submitProposal(
    projectId: number,
    text: string,
    price?: number
  ): Promise<ProposalResult> {
    if (!this.client) {
      throw new Error("Kwork client not initialized");
    }

    try {
      const result = await this.client.propose(projectId, text, price);

      if (result) {
        return { success: true };
      }

      return {
        success: false,
        error: "Не удалось отправить предложение",
      };
    } catch (error) {
      return {
        success: false,
        error: `Ошибка отправки предложения: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }

  /**
   * Получить профиль пользователя
   */
  async getProfile(): Promise<KworkProfile> {
    if (!this.client) {
      throw new Error("Kwork client not initialized");
    }

    try {
      const profile = await this.client.getMe();

      return {
        username: profile.username || "unknown",
        balance: profile.balance || 0,
        rating: profile.rating || 0,
        freeAmount: profile.free_amount || 0,
      };
    } catch (error) {
      throw new Error(`Failed to get profile: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }

  /**
   * Получить название категории по ID
   */
  private getCategoryName(categoryId: number): string {
    const categories: Record<number, string> = {
      1: "Design",
      2: "Development & IT",
      3: "Writing & Translations",
      4: "SEO & Web Traffic",
      5: "Digital Marketing & SMM",
      6: "Audio & Video",
      7: "Business & Lifestyle",
    };

    return categories[categoryId] || `Category ${categoryId}`;
  }
}

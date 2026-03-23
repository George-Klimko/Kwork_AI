/**
 * Notification Service Implementation
 * 
 * Сервис уведомлений пользователей
 * Следует принципу Single Responsibility
 */

import type { INotificationService } from "../../domain/service-interfaces.js";
import type { User, Project, Filter } from "../../domain/entities.js";
import { Bot } from "grammy";

interface NotificationDependencies {
  bot: Bot;
}

export class NotificationService implements INotificationService {
  private readonly dependencies: NotificationDependencies;

  constructor(dependencies: NotificationDependencies) {
    this.dependencies = dependencies;
  }

  /**
   * Отправка уведомления о новом проекте
   */
  async sendNewProjectAlert(
    user: User,
    project: Project,
    filter: Filter
  ): Promise<void> {
    try {
      const keyboard = this.createProjectKeyboard(project);

      const alertText =
        `🔔 **Новый заказ!**\n\n` +
        `📦 **${project.title}**\n\n` +
        `💰 Бюджет: ${project.budget.formatted}\n` +
        `📂 Категория: ${project.categoryName}\n` +
        `💬 Откликов: ${project.responsesCount}\n` +
        `⏰ Опубликовано: ${this.formatProjectAge(project.publishedAt)}\n\n` +
        `📝 **Описание:**\n${this.truncateText(project.description, 500)}\n\n` +
        `🔹 Фильтр: ${filter.name}`;

      await this.dependencies.bot.api.sendMessage(Number(user.telegramId), alertText, {
        parse_mode: "Markdown",
        reply_markup: keyboard,
      });
    } catch (error) {
      console.error(
        `Failed to send alert to user ${user.telegramId}:`,
        error instanceof Error ? error.message : error
      );
      throw error;
    }
  }

  /**
   * Отправка уведомления об ошибке
   */
  async sendErrorResponse(user: User, error: string): Promise<void> {
    try {
      await this.dependencies.bot.api.sendMessage(
        Number(user.telegramId),
        `❌ **Ошибка**\n\n${error}`,
        {
          parse_mode: "Markdown",
        }
      );
    } catch (sendError) {
      console.error(
        `Failed to send error to user ${user.telegramId}:`,
        sendError instanceof Error ? sendError.message : sendError
      );
    }
  }

  /**
   * Создание клавиатуры для проекта
   */
  private createProjectKeyboard(project: Project) {
    const { InlineKeyboard } = require("grammy");

    return new InlineKeyboard()
      .text("🤖 Сгенерировать отклик", `gen_response_${project.kworkId}`)
      .row()
      .text("📝 Мой шаблон", `my_template_${project.kworkId}`)
      .row()
      .text("✅ Прочитано", `mark_read_${project.id}`)
      .text("❌ Пропустить", `skip_project_${project.id}`)
      .row()
      .text("🌐 Открыть на Kwork", project.url);
  }

  /**
   * Форматирование возраста проекта
   */
  private formatProjectAge(publishedAt: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - publishedAt.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Только что";
    if (diffMins < 60) return `${diffMins} мин. назад`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} ч. назад`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} дн. назад`;
  }

  /**
   * Обрезка текста
   */
  private truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
}

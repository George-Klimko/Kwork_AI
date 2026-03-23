/**
 * Gemini Service Implementation
 * 
 * Сервис для генерации откликов через Google Gemini API
 * Следует принципу Single Responsibility
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import type {
  IGeminiService,
  ResponseGenerationContext,
} from "../../domain/service-interfaces.js";

export class GeminiService implements IGeminiService {
  private readonly genAI: GoogleGenerativeAI;
  private readonly model: ReturnType<GoogleGenerativeAI["getGenerativeModel"]>;

  constructor(apiKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({
      model: "gemini-2.0-flash-exp",
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 1024,
      },
    });
  }

  /**
   * Сгенерировать первоначальный отклик на проект
   */
  async generateResponse(context: ResponseGenerationContext): Promise<string> {
    const prompt = this.buildInitialPrompt(context);

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      return this.cleanResponse(text);
    } catch (error) {
      throw new Error(
        `Gemini API error: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  /**
   * Перегенерировать отклик с учётом правок
   */
  async regenerateResponse(
    context: ResponseGenerationContext,
    previousResponse: string,
    changes: string
  ): Promise<string> {
    const prompt = this.buildRegeneratePrompt(context, previousResponse, changes);

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      return this.cleanResponse(text);
    } catch (error) {
      throw new Error(
        `Gemini API error: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  /**
   * Построение промпта для первоначальной генерации
   */
  private buildInitialPrompt(context: ResponseGenerationContext): string {
    const { project, userSkills, tone, additionalInfo } = context;

    const toneInstructions: Record<string, string> = {
      formal: "Официальный, профессиональный тон",
      friendly: "Дружелюбный, но профессиональный тон",
      professional: "Деловой, экспертный тон",
    };

    return `Ты опытный фрилансер на бирже Kwork.ru. Твоя задача — написать качественный отклик на проект.

## Информация о проекте:
**Название:** ${project.title}
**Бюджет:** ${project.budget.formatted}
**Категория:** ${project.categoryName}
**Описание:**
${project.description}

${project.customerLogin ? `**Заказчик:** ${project.customerLogin}` : ""}
**Откликов:** ${project.responsesCount}

## Требования к отклику:
- Тон: ${toneInstructions[tone ?? "professional"]}
${userSkills?.length ? `- Навыки исполнителя: ${userSkills.join(", ")}` : ""}
${additionalInfo ? `- Дополнительно: ${additionalInfo}` : ""}

## Структура отклика:
1. Персональное приветствие
2. Краткое понимание задачи (1-2 предложения)
3. Предложение решения с указанием опыта
4. Призыв к действию (предложение обсудить детали)
5. Подпись

## Важные правила:
- Не используй шаблонные фразы вроде "Я готов выполнить эту работу"
- Пиши конкретно по задаче из описания
- Объём: 4-6 предложений
- Не упоминай конкретные цены, если бюджет не указан
- Пиши на русском языке

Напиши только текст отклика, без дополнительных комментариев.`;
  }

  /**
   * Построение промпта для перегенерации с правками
   */
  private buildRegeneratePrompt(
    context: ResponseGenerationContext,
    previousResponse: string,
    changes: string
  ): string {
    const { project } = context;

    return `Ты опытный фрилансер на бирже Kwork.ru. Тебе нужно улучшить отклик на проект с учётом правок.

## Информация о проекте:
**Название:** ${project.title}
**Бюджет:** ${project.budget.formatted}

## Текущий отклик:
${previousResponse}

## Правки, которые нужно внести:
${changes}

## Требования:
- Сохрани основную структуру и смысл текущего отклика
- Внеси только указанные правки
- Не меняй тон и стиль без необходимости
- Пиши на русском языке

Напиши только обновлённый текст отклика, без дополнительных комментариев.`;
  }

  /**
   * Очистка ответа от лишних символов и форматирования
   */
  private cleanResponse(text: string): string {
    return (
      text
        // Удаление маркеров кода
        .replace(/```[\s\S]*?```/g, "")
        // Удаление лишних звёздочек
        .replace(/\*\*/g, "")
        // Удаление лишних пробелов
        .replace(/\n{3,}/g, "\n\n")
        // Trim
        .trim()
    );
  }
}

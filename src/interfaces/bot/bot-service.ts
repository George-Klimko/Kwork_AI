/**
 * Bot Service Implementation
 * 
 * Основной сервис Telegram бота на grammY
 * Следует принципу Single Responsibility
 */

import { Bot, Context, InlineKeyboard } from "grammy";
import { User as DomainUser, ResponseDraft, Filter } from "../../domain/entities.js";
import type { Project } from "../../domain/entities.js";
import type {
  IUserRepository,
  IFilterRepository,
  IProjectRepository,
  ISentProjectRepository,
  IResponseDraftRepository,
} from "../../domain/repository-interfaces.js";
import type {
  IKworkService,
  IGeminiService,
  IEncryptionService,
} from "../../domain/service-interfaces.js";
import { sessionStore } from "../../infrastructure/session/session-store.js";
import {
  createMainMenuKeyboard,
  createProjectKeyboard,
  createResponseKeyboard,
  createFiltersListKeyboard,
  createFilterManageKeyboard,
  createSettingsKeyboard,
  createCategoriesKeyboard,
} from "./keyboards.js";

interface BotConfig {
  token: string;
  pollingLimit?: number;
  allowedUpdates?: string[];
}

interface BotDependencies {
  userRepository: IUserRepository;
  filterRepository: IFilterRepository;
  projectRepository: IProjectRepository;
  sentProjectRepository: ISentProjectRepository;
  responseDraftRepository: IResponseDraftRepository;
  kworkService: IKworkService;
  geminiService: IGeminiService;
  encryptionService: IEncryptionService;
}

export class BotService {
  private readonly bot: Bot<Context>;
  private readonly dependencies: BotDependencies;
  private isRunning = false;

  constructor(config: BotConfig, dependencies: BotDependencies) {
    this.bot = new Bot<Context>(config.token);
    this.dependencies = dependencies;
    this.setupHandlers();
  }

  /**
   * Настройка обработчиков команд и сообщений
   */
  private setupHandlers(): void {
    // Обработчик команды /start
    this.bot.command("start", async (ctx) => {
      await this.handleStart(ctx);
    });

    // Обработчик команды /help
    this.bot.command("help", async (ctx) => {
      await this.handleHelp(ctx);
    });

    // Обработчик команды /filters
    this.bot.command("filters", async (ctx) => {
      await this.handleFiltersList(ctx);
    });

    // Обработчик команды /status
    this.bot.command("status", async (ctx) => {
      await this.handleStatus(ctx);
    });

    // Обработчик callback query
    this.bot.on("callback_query", async (ctx) => {
      await this.handleCallbackQuery(ctx);
    });

    // Обработчик текстовых сообщений
    this.bot.on("message:text", async (ctx) => {
      await this.handleStateMessage(ctx);
    });

    // Обработчик новых пользователей
    this.bot.on(":new_chat_members", async (ctx) => {
      await this.handleNewUser(ctx);
    });

    // Обработчик для state machine (все текстовые сообщения)
    this.bot.on("message", async (ctx) => {
      await this.handleStateMessage(ctx);
    });

    // Error handler
    this.bot.catch(async (err) => {
      console.error("Bot error:", err);
    });
  }

  /**
   * Обработчик команды /start
   */
  private async handleStart(ctx: Context): Promise<void> {
    const telegramId = BigInt(ctx.from?.id ?? 0);

    // Проверяем, есть ли пользователь в БД
    let user = await this.dependencies.userRepository.findByTelegramId(telegramId);

    if (!user) {
      // Создаём нового пользователя
      user = DomainUser.createNew({
        telegramId,
        username: ctx.from?.username ?? null,
        firstName: ctx.from?.first_name ?? null,
        lastName: ctx.from?.last_name ?? null,
        languageCode: ctx.from?.language_code ?? "ru",
      });
      await this.dependencies.userRepository.create(user);
    }

    const welcomeText = `👋 Привет, ${user.displayName}!

Я **Kwork AI Bot** — твой помощник для поиска заказов на Kwork.

🔹 **Что я умею:**
• Мониторю биржу Kwork по твоим фильтрам
• Мгновенно уведомляю о новых заказах
• Генерирую отклики через AI (Gemini)
• Помогаю редактировать и отправлять отклики

📋 **Для начала работы:**
1. Настрой фильтры поиска (команда /filters)
2. Подключи аккаунт Kwork (через ⚙️ Настройки)
3. Получай уведомления о новых заказах!

Выбери действие:`;

    await ctx.reply(welcomeText, {
      reply_markup: createMainMenuKeyboard(),
      parse_mode: "Markdown",
    });
  }

  /**
   * Обработчик команды /help
   */
  private async handleHelp(ctx: Context): Promise<void> {
    const helpText = `❓ **Помощь**

**Основные команды:**
/start — Главное меню
/filters — Управление фильтрами
/status — Статус бота
/help — Эта справка

**Как это работает:**

1️⃣ **Создай фильтр**
   - Укажи категории для поиска
   - Добавь ключевые слова
   - Настрой бюджет

2️⃣ **Получай уведомления**
   - Бот проверяет биржу каждые 5 минут
   - Присылает новые заказы по твоим фильтрам

3️⃣ **Генерируй отклики**
   - Нажми "🤖 Сгенерировать отклик"
   - AI создаст персонализированный текст
   - Отредактируй при необходимости
   - Отправь на Kwork

**Нужна помощь?**
Свяжись с разработчиком: @your_username`;

    await ctx.reply(helpText, { parse_mode: "Markdown" });
  }

  /**
   * Обработчик команды /filters
   */
  private async handleFiltersList(ctx: Context): Promise<void> {
    const telegramId = BigInt(ctx.from?.id ?? 0);
    const user = await this.dependencies.userRepository.findByTelegramId(telegramId);

    if (!user || !user.id) {
      await ctx.reply("❌ Пользователь не найден. Нажмите /start");
      return;
    }

    const filters = await this.dependencies.filterRepository.findByUserId(user.id);

    if (filters.length === 0) {
      await ctx.reply(
        "📭 У вас пока нет фильтров.\n\nСоздайте первый фильтр, чтобы получать уведомления о новых заказах!",
        {
          reply_markup: new InlineKeyboard().text("➕ Добавить фильтр", "filter_add"),
        }
      );
      return;
    }

    const filtersList = filters
      .map((f) => {
        const status = f.isActive ? "✅" : "⏸️";
        const cats = f.criteria.categories.length;
        return `${status} **${f.name}**\n   Категорий: ${cats}`;
      })
      .join("\n\n");

    await ctx.reply(`📋 **Ваши фильтры:**\n\n${filtersList}`, {
      parse_mode: "Markdown",
      reply_markup: createFiltersListKeyboard(
        filters.map((f) => ({ id: f.id!, name: f.name, isActive: f.isActive }))
      ),
    });
  }

  /**
   * Обработчик команды /status
   */
  private async handleStatus(ctx: Context): Promise<void> {
    const telegramId = BigInt(ctx.from?.id ?? 0);
    const user = await this.dependencies.userRepository.findByTelegramId(telegramId);

    if (!user) {
      await ctx.reply("❌ Пользователь не найден");
      return;
    }

    const filters = await this.dependencies.filterRepository.findByUserId(user.id!);
    const activeFilters = filters.filter((f) => f.isActive).length;
    const drafts = await this.dependencies.responseDraftRepository.findByUserId(user.id!);

    const statusText = `📊 **Статистика**

👤 **Пользователь:** ${user.displayName}
🔹 **ID:** \`${user.telegramId}\`

📋 **Фильтры:**
• Активные: ${activeFilters}
• Всего: ${filters.length}

📝 **Черновики откликов:** ${drafts.length}

🔗 **Kwork:** ${user.hasKworkAccount ? "✅ Подключён" : "❌ Не подключён"}

⏰ **Бот работает:** ${this.isRunning ? "✅ Активен" : "⏸️ На паузе"}`;

    await ctx.reply(statusText, { parse_mode: "Markdown" });
  }

  /**
   * Обработчик callback query
   */
  private async handleCallbackQuery(ctx: Context): Promise<void> {
    const query = ctx.callbackQuery;
    const data = query?.data;

    if (!data) return;

    // Acknowledge callback
    await ctx.answerCallbackQuery();

    const telegramId = String(ctx.from?.id ?? 0);

    // Обработка выбора категорий (state machine)
    if (data.startsWith("cat_toggle_")) {
      await this.handleCategoryToggle(ctx, telegramId, parseInt(data.replace("cat_toggle_", "")));
      return;
    }

    if (data === "cat_done") {
      await this.handleCategoriesDone(ctx, telegramId);
      return;
    }

    // Роутинг по callback data
    if (data.startsWith("filter_manage_")) {
      await this.handleFilterManage(ctx, parseInt(data.replace("filter_manage_", "")));
    } else if (data.startsWith("filter_delete_")) {
      await this.handleFilterDelete(ctx, parseInt(data.replace("filter_delete_", "")));
    } else if (data === "filter_add") {
      await this.handleFilterAdd(ctx);
    } else if (data === "filters_list") {
      await this.handleFiltersList(ctx);
    } else if (data.startsWith("gen_response_")) {
      const kworkId = parseInt(data.replace("gen_response_", ""));
      await this.handleGenerateResponse(ctx, kworkId);
    } else if (data.startsWith("send_response_")) {
      const draftId = parseInt(data.replace("send_response_", ""));
      await this.handleSendResponse(ctx, draftId);
    } else if (data.startsWith("regen_response_")) {
      const draftId = parseInt(data.replace("regen_response_", ""));
      await this.handleRegenerateResponse(ctx, draftId);
    } else if (data === "status") {
      await this.handleStatus(ctx);
    } else if (data === "help") {
      await this.handleHelp(ctx);
    } else if (data === "settings") {
      await this.handleSettings(ctx);
    } else if (data === "kwork_connect") {
      await this.handleKworkConnect(ctx);
    } else if (data.startsWith("filter_toggle_")) {
      await this.handleFilterToggle(ctx, parseInt(data.replace("filter_toggle_", "")));
    } else if (data.startsWith("filter_edit_")) {
      await this.handleFilterEdit(ctx, parseInt(data.replace("filter_edit_", "")));
    }
  }

  /**
   * Обработчик переключения категории
   */
  private async handleCategoryToggle(
    ctx: Context,
    telegramId: string,
    categoryId: number
  ): Promise<void> {
    const filterData = sessionStore.getCurrentFilterData(telegramId);
    if (!filterData) {
      await ctx.reply("❌ Сессия истекла. Начните сначала /filters");
      return;
    }

    const categories = filterData.categories;
    const index = categories.indexOf(categoryId);

    if (index > -1) {
      categories.splice(index, 1);
    } else {
      categories.push(categoryId);
    }

    sessionStore.updateFilterData(telegramId, { categories });

    await ctx.editMessageText(
      "**Шаг 2/8:** Выберите категории\n\n" +
        "Нажимайте на кнопки для выбора (можно несколько):\n\n" +
        "Когда закончите, нажмите **Готово**",
      {
        parse_mode: "Markdown",
        reply_markup: createCategoriesKeyboard(categories),
      }
    );
  }

  /**
   * Обработчик завершения выбора категорий
   */
  private async handleCategoriesDone(
    ctx: Context,
    telegramId: string
  ): Promise<void> {
    const filterData = sessionStore.getCurrentFilterData(telegramId);
    
    if (!filterData || filterData.categories.length === 0) {
      await ctx.reply("❌ Выберите хотя бы одну категорию");
      return;
    }

    sessionStore.setState(telegramId, {
      type: "CREATING_FILTER_KEYWORDS_ANY",
      createdAt: Date.now(),
      data: { filterData },
    });

    await ctx.reply(
      `✅ Категории сохранены: ${filterData.categories.join(", ")}\n\n` +
        "**Шаг 3/8:** Ключевые слова (любое из)\n\n" +
        "Введите слова через запятую (достаточно любого):\n\n" +
        "Или отправьте **-** чтобы пропустить",
      { parse_mode: "Markdown" }
    );
  }

  /**
   * Обработчик переключения фильтра
   */
  private async handleFilterToggle(ctx: Context, filterId: number): Promise<void> {
    const filter = await this.dependencies.filterRepository.findById(filterId);
    if (!filter) {
      await ctx.reply("❌ Фильтр не найден");
      return;
    }

    await this.dependencies.filterRepository.update(
      filter.update({ isActive: !filter.isActive })
    );

    await ctx.reply(
      `✅ Фильтр "${filter.name}" ${filter.isActive ? "активирован" : "приостановлен"}`
    );
    await this.handleFilterManage(ctx, filterId);
  }

  /**
   * Обработчик редактирования фильтра
   */
  private async handleFilterEdit(_ctx: Context, _filterId: number): Promise<void> {
    await this.bot.api.sendMessage(0, "✏️ Редактирование фильтра в разработке...");
  }

  /**
   * Обработчик подключения Kwork
   */
  private async handleKworkConnect(ctx: Context): Promise<void> {
    const telegramId = String(ctx.from?.id ?? 0);
    
    sessionStore.setState(telegramId, {
      type: "CONNECTING_KWORK",
      createdAt: Date.now(),
      data: {},
    });

    await ctx.reply(
      "🔐 **Подключение Kwork**\n\n" +
        "Отправьте логин и пароль в формате:\n" +
        "`логин:пароль`\n\n" +
        "Или нажмите /cancel для отмены",
      { parse_mode: "Markdown" }
    );
  }

  /**
   * Обработчик управления фильтром
   */
  private async handleFilterManage(ctx: Context, filterId: number): Promise<void> {
    const filter = await this.dependencies.filterRepository.findById(filterId);

    if (!filter) {
      await ctx.reply("❌ Фильтр не найден");
      return;
    }

    const status = filter.isActive ? "✅ Активен" : "⏸️ На паузе";
    const infoText = `📋 **Фильтр: ${filter.name}**

${status}

**Категории:** ${filter.criteria.categories.join(", ")}
**Ключевые слова (любое):** ${filter.criteria.keywordsAny?.join(", ") ?? "—"}
**Бюджет:** ${filter.criteria.budgetMin ?? 0} - ${filter.criteria.budgetMax ?? "∞"} ₽
**Только новые:** ${filter.criteria.onlyNew ? "✅ Да" : "❌ Нет"}

**Последняя проверка:** ${filter.lastCheckAt?.toLocaleString("ru-RU") ?? "Никогда"}`;

    await ctx.reply(infoText, {
      parse_mode: "Markdown",
      reply_markup: createFilterManageKeyboard(filterId, filter.isActive),
    });
  }

  /**
   * Обработчик удаления фильтра
   */
  private async handleFilterDelete(ctx: Context, filterId: number): Promise<void> {
    await this.dependencies.filterRepository.delete(filterId);
    await ctx.reply("✅ Фильтр удалён");
    await this.handleFiltersList(ctx);
  }

  /**
   * Обработчик добавления фильтра (начало мастера)
   */
  private async handleFilterAdd(ctx: Context): Promise<void> {
    const telegramId = String(ctx.from?.id ?? 0);
    
    // Инициализируем состояние
    sessionStore.initFilterData(telegramId);
    
    await ctx.reply(
      "📝 **Мастер создания фильтра**\n\n" +
        "**Шаг 1/8:** Название фильтра\n\n" +
        "Введите название (например: _Дизайн логотипов_):\n\n" +
        "Или нажмите /cancel для отмены",
      { parse_mode: "Markdown" }
    );
  }

  /**
   * Обработчик генерации отклика
   */
  private async handleGenerateResponse(ctx: Context, kworkId: number): Promise<void> {
    const telegramId = BigInt(ctx.from?.id ?? 0);
    const user = await this.dependencies.userRepository.findByTelegramId(telegramId);

    if (!user || !user.id) {
      await ctx.reply("❌ Пользователь не найден");
      return;
    }

    // Получаем проект из БД
    const project = await this.dependencies.projectRepository.findByKworkId(kworkId);

    if (!project) {
      await ctx.reply("❌ Проект не найден в базе");
      return;
    }

    // Показываем статус генерации
    await ctx.reply("🤖 Генерирую отклик...");

    try {
      // Генерируем отклик через Gemini
      const response = await this.dependencies.geminiService.generateResponse({
        project,
        tone: "professional",
      });

      // Сохраняем черновик
      const draft = ResponseDraft.createNew({
        userId: user.id,
        kworkId: project.kworkId,
        content: response,
        messageId: BigInt(ctx.msg?.message_id ?? 0),
        chatId: BigInt(ctx.chat?.id ?? 0),
      });

      await this.dependencies.responseDraftRepository.create(draft);

      // Редактируем сообщение с откликом
      const responseText = `📝 **Сгенерированный отклик**\n\n${response}`;

      await ctx.editMessageText(responseText, {
        parse_mode: "Markdown",
        reply_markup: createResponseKeyboard(draft.id!, kworkId),
      });
    } catch (error) {
      await ctx.editMessageText(
        `❌ Ошибка генерации: ${error instanceof Error ? error.message : "Неизвестная ошибка"}`
      );
    }
  }

  /**
   * Обработчик отправки отклика
   */
  private async handleSendResponse(ctx: Context, draftId: number): Promise<void> {
    const draft = await this.dependencies.responseDraftRepository.findById(draftId);

    if (!draft) {
      await ctx.reply("❌ Черновик не найден");
      return;
    }

    // TODO: Интеграция с Kwork API для отправки
    await ctx.reply(
      "⏳ Отправка отклика...\n\n" +
        "В текущей версии скопируйте текст и отправьте вручную на Kwork.\n\n" +
        `📋 Текст:\n${draft.content}`
    );

    // Помечаем как отправленный
    await this.dependencies.responseDraftRepository.delete(draftId);
  }

  /**
   * Обработчик перегенерации отклика
   */
  private async handleRegenerateResponse(ctx: Context, draftId: number): Promise<void> {
    const draft = await this.dependencies.responseDraftRepository.findById(draftId);

    if (!draft) {
      await ctx.reply("❌ Черновик не найден");
      return;
    }

    await ctx.reply(
      "🔄 **Перегенерация отклика**\n\n" +
        "Напишите, что нужно изменить (например: 'Добавь про опыт 5+ лет'):\n\n" +
        "Или нажмите /cancel для отмены",
      { parse_mode: "Markdown" }
    );
    // Здесь нужна логика ожидания ответа пользователя
  }

  /**
   * Обработчик настроек
   */
  private async handleSettings(ctx: Context): Promise<void> {
    const telegramId = BigInt(ctx.from?.id ?? 0);
    const user = await this.dependencies.userRepository.findByTelegramId(telegramId);

    const hasKwork = user?.hasKworkAccount ?? false;

    await ctx.reply("⚙️ **Настройки**\n\nВыберите параметр:", {
      parse_mode: "Markdown",
      reply_markup: createSettingsKeyboard(hasKwork),
    });
  }

  /**
   * Обработчик текстовых сообщений (для state machine)
   */
  private async handleStateMessage(ctx: Context): Promise<void> {
    const telegramId = String(ctx.from?.id ?? 0);
    const text = ctx.message?.text;

    if (!text) return;

    const state = sessionStore.getState(telegramId);
    if (!state) return;

    // Обработка команд отмены
    if (text.toLowerCase() === "/cancel") {
      sessionStore.deleteState(telegramId);
      await ctx.reply("❌ Отменено");
      await this.handleFiltersList(ctx);
      return;
    }

    // Обработка по шагам мастера
    switch (state.type) {
      case "CREATING_FILTER_NAME":
        await this.handleFilterNameStep(ctx, telegramId, text);
        break;
      case "CREATING_FILTER_CATEGORIES":
        // Обработка через callback
        break;
      case "CREATING_FILTER_KEYWORDS_ANY":
        await this.handleFilterKeywordsAnyStep(ctx, telegramId, text);
        break;
      case "CREATING_FILTER_KEYWORDS_ALL":
        await this.handleFilterKeywordsAllStep(ctx, telegramId, text);
        break;
      case "CREATING_FILTER_EXCLUDE":
        await this.handleFilterExcludeStep(ctx, telegramId, text);
        break;
      case "CREATING_FILTER_BUDGET_MIN":
        await this.handleFilterBudgetMinStep(ctx, telegramId, text);
        break;
      case "CREATING_FILTER_BUDGET_MAX":
        await this.handleFilterBudgetMaxStep(ctx, telegramId, text);
        break;
      case "CREATING_FILTER_LANGUAGE":
        // Обработка через callback
        break;
      case "CREATING_FILTER_ONLY_NEW":
        // Обработка через callback
        break;
      case "REGENERATING_RESPONSE":
        await this.handleRegenerateStep(ctx, telegramId, text);
        break;
      case "CONNECTING_KWORK":
        await this.handleKworkConnectStep(ctx, telegramId, text);
        break;
    }
  }

  /**
   * Шаг 1: Название фильтра
   */
  private async handleFilterNameStep(
    ctx: Context,
    telegramId: string,
    text: string
  ): Promise<void> {
    if (text.length < 3) {
      await ctx.reply("❌ Название должно быть не менее 3 символов");
      return;
    }

    sessionStore.updateFilterData(telegramId, { name: text.trim() });
    sessionStore.setState(telegramId, {
      type: "CREATING_FILTER_CATEGORIES",
      createdAt: Date.now(),
      data: { filterData: sessionStore.getCurrentFilterData(telegramId) },
    });

    await ctx.reply(
      "✅ Название сохранено\n\n" +
        "**Шаг 2/8:** Выберите категории\n\n" +
        "Нажимайте на кнопки для выбора (можно несколько):\n\n" +
        "Когда закончите, нажмите **Готово**",
      {
        parse_mode: "Markdown",
        reply_markup: createCategoriesKeyboard(),
      }
    );
  }

  /**
   * Шаг: Ключевые слова (любое из)
   */
  private async handleFilterKeywordsAnyStep(
    ctx: Context,
    telegramId: string,
    text: string
  ): Promise<void> {
    const keywords = text.split(",").map((k) => k.trim()).filter((k) => k.length > 0);

    sessionStore.updateFilterData(telegramId, { keywordsAny: keywords });
    sessionStore.setState(telegramId, {
      type: "CREATING_FILTER_KEYWORDS_ALL",
      createdAt: Date.now(),
      data: { filterData: sessionStore.getCurrentFilterData(telegramId) },
    });

    await ctx.reply(
      "✅ Ключевые слова сохранены\n\n" +
        "**Шаг 4/8:** Ключевые слова (все)\n\n" +
        "Введите слова, которые должны быть **все сразу** (через запятую):\n\n" +
        "Или отправьте **-** чтобы пропустить",
      { parse_mode: "Markdown" }
    );
  }

  /**
   * Шаг: Ключевые слова (все)
   */
  private async handleFilterKeywordsAllStep(
    ctx: Context,
    telegramId: string,
    text: string
  ): Promise<void> {
    if (text === "-") {
      await this.moveToNextFilterStep(ctx, telegramId, "CREATING_FILTER_EXCLUDE");
      return;
    }

    const keywords = text.split(",").map((k) => k.trim()).filter((k) => k.length > 0);
    sessionStore.updateFilterData(telegramId, { keywordsAll: keywords });
    await this.moveToNextFilterStep(ctx, telegramId, "CREATING_FILTER_EXCLUDE");
  }

  /**
   * Шаг: Исключить слова
   */
  private async handleFilterExcludeStep(
    ctx: Context,
    telegramId: string,
    text: string
  ): Promise<void> {
    if (text === "-") {
      await this.moveToNextFilterStep(ctx, telegramId, "CREATING_FILTER_BUDGET_MIN");
      return;
    }

    const words = text.split(",").map((w) => w.trim()).filter((w) => w.length > 0);
    sessionStore.updateFilterData(telegramId, { excludeWords: words });
    await this.moveToNextFilterStep(ctx, telegramId, "CREATING_FILTER_BUDGET_MIN");
  }

  /**
   * Шаг: Минимальный бюджет
   */
  private async handleFilterBudgetMinStep(
    ctx: Context,
    telegramId: string,
    text: string
  ): Promise<void> {
    if (text === "-") {
      await this.moveToNextFilterStep(ctx, telegramId, "CREATING_FILTER_BUDGET_MAX");
      return;
    }

    const budget = parseInt(text.replace(/\D/g, ""), 10);
    if (isNaN(budget) || budget < 0) {
      await ctx.reply("❌ Введите число больше 0 или **-** для пропуска");
      return;
    }

    sessionStore.updateFilterData(telegramId, { budgetMin: budget });
    sessionStore.setState(telegramId, {
      type: "CREATING_FILTER_BUDGET_MAX",
      createdAt: Date.now(),
      data: { filterData: sessionStore.getCurrentFilterData(telegramId) },
    });

    await ctx.reply(
      "✅ Минимальный бюджет установлен\n\n" +
        "**Шаг 7/8:** Максимальный бюджет\n\n" +
        "Введите максимальную сумму (или **-** чтобы пропустить)",
      { parse_mode: "Markdown" }
    );
  }

  /**
   * Шаг: Максимальный бюджет
   */
  private async handleFilterBudgetMaxStep(
    ctx: Context,
    telegramId: string,
    text: string
  ): Promise<void> {
    if (text === "-") {
      await this.finishFilterCreation(ctx, telegramId);
      return;
    }

    const budget = parseInt(text.replace(/\D/g, ""), 10);
    if (isNaN(budget) || budget < 0) {
      await ctx.reply("❌ Введите число больше 0 или **-** для пропуска");
      return;
    }

    sessionStore.updateFilterData(telegramId, { budgetMax: budget });
    await this.finishFilterCreation(ctx, telegramId);
  }

  /**
   * Переход к следующему шагу
   */
  private async moveToNextFilterStep(
    ctx: Context,
    telegramId: string,
    nextStep: DialogStateType
  ): Promise<void> {
    sessionStore.setState(telegramId, {
      type: nextStep,
      createdAt: Date.now(),
      data: { filterData: sessionStore.getCurrentFilterData(telegramId) },
    });

    const filterData = sessionStore.getCurrentFilterData(telegramId);

    if (nextStep === "CREATING_FILTER_KEYWORDS_ANY") {
      await ctx.reply(
        "**Шаг 3/8:** Ключевые слова (любое из)\n\n" +
          "Введите слова через запятую (достаточно любого):\n\n" +
          "Или отправьте **-** чтобы пропустить",
        { parse_mode: "Markdown" }
      );
    } else if (nextStep === "CREATING_FILTER_EXCLUDE") {
      await ctx.reply(
        "**Шаг 5/8:** Исключить слова\n\n" +
          "Введите слова, которые исключат проекты (через запятую):\n\n" +
          "Или отправьте **-** чтобы пропустить",
        { parse_mode: "Markdown" }
      );
    } else if (nextStep === "CREATING_FILTER_BUDGET_MIN") {
      await ctx.reply(
        "**Шаг 6/8:** Минимальный бюджет\n\n" +
          "Введите минимальную сумму в рублях (или **-** чтобы пропустить):\n\n" +
          `Текущие категории: ${filterData?.categories.join(", ") || "—"}`,
        { parse_mode: "Markdown" }
      );
    }
  }

  /**
   * Завершение создания фильтра
   */
  private async finishFilterCreation(
    ctx: Context,
    telegramId: string
  ): Promise<void> {
    const user = await this.dependencies.userRepository.findByTelegramId(
      BigInt(telegramId)
    );

    if (!user || !user.id) {
      await ctx.reply("❌ Пользователь не найден");
      return;
    }

    const filterData = sessionStore.getCurrentFilterData(telegramId);
    if (!filterData || !filterData.name || filterData.categories.length === 0) {
      await ctx.reply("❌ Ошибка: не заполнены обязательные поля");
      return;
    }

    // Создаём фильтр
    const filter = Filter.createNew({
      userId: user.id,
      name: filterData.name,
      description: null,
      criteria: {
        categories: filterData.categories,
        keywordsAny: filterData.keywordsAny,
        keywordsAll: filterData.keywordsAll,
        excludeWords: filterData.excludeWords,
        budgetMin: filterData.budgetMin,
        budgetMax: filterData.budgetMax,
        language: filterData.language,
        onlyNew: filterData.onlyNew,
      },
    });

    await this.dependencies.filterRepository.create(filter);
    sessionStore.deleteState(telegramId);

    await ctx.reply(
      `✅ **Фильтр "${filterData.name}" создан!**\n\n` +
        "Теперь вы будете получать уведомления о новых заказах.\n\n" +
        "Бот проверяет биржу каждые 5 минут.",
      { parse_mode: "Markdown" }
    );

    await this.handleFiltersList(ctx);
  }

  /**
   * Обработчик перегенерации отклика (шаг)
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private async handleRegenerateStep(
    _ctx: Context,
    telegramId: string,
    _text: string
  ): Promise<void> {
    // TODO: Логика перегенерации
    sessionStore.deleteState(telegramId);
  }

  /**
   * Обработчик подключения Kwork (шаг)
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private async handleKworkConnectStep(
    _ctx: Context,
    telegramId: string,
    _text: string
  ): Promise<void> {
    // TODO: Логика подключения Kwork
    sessionStore.deleteState(telegramId);
  }

  /**
   * Обработчик новых пользователей
   */
  private async handleNewUser(_ctx: Context): Promise<void> {
    // Логика для добавления в групповые чаты
  }

  /**
   * Отправка уведомления о новом проекте
   */
  async sendProjectAlert(
    telegramId: bigint,
    project: Project,
    filter: Filter
  ): Promise<void> {
    try {
      const keyboard = createProjectKeyboard(project.id!, project.kworkId);

      const alertText = `🔔 **Новый заказ!**\n\n` +
        `📦 **${project.title}**\n\n` +
        `💰 Бюджет: ${project.budget.formatted}\n` +
        `📂 Категория: ${project.categoryName}\n` +
        `💬 Откликов: ${project.responsesCount}\n` +
        `⏰ Опубликовано: ${project.ageInMinutes} мин. назад\n\n` +
        `📝 **Описание:**\n${project.description.slice(0, 500)}${project.description.length > 500 ? "..." : ""}\n\n` +
        `🔹 Фильтр: ${filter.name}`;

      await this.bot.api.sendMessage(Number(telegramId), alertText, {
        parse_mode: "Markdown",
        reply_markup: keyboard,
      });
    } catch (error) {
      console.error(`Failed to send alert to ${telegramId}:`, error);
    }
  }

  /**
   * Запуск бота
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      throw new Error("Bot is already running");
    }

    this.isRunning = true;
    await this.bot.start({
      allowed_updates: ["message", "callback_query"],
    });

    console.log("✅ Bot started");
  }

  /**
   * Остановка бота
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    await this.bot.stop();
    console.log("⏹️ Bot stopped");
  }

  /**
   * Проверка статуса
   */
  isBotRunning(): boolean {
    return this.isRunning;
  }
}

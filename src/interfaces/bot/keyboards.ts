/**
 * Keyboard Factory
 * 
 * Фабрика для создания inline-клавиатур
 * Следует принципу Single Responsibility
 */

import { InlineKeyboard } from "grammy";

/**
 * Главное меню бота
 */
export function createMainMenuKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("🔍 Мои фильтры", "filters_list")
    .row()
    .text("📊 Статус", "status")
    .text("⚙️ Настройки", "settings")
    .row()
    .text("❓ Помощь", "help");
}

/**
 * Клавиатура для управления фильтрами
 */
export function createFiltersListKeyboard(filters: Array<{ id: number; name: string; isActive: boolean }>): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  for (const filter of filters) {
    const status = filter.isActive ? "✅" : "⏸️";
    keyboard.text(`${status} ${filter.name}`, `filter_manage_${filter.id}`);
  }

  keyboard.row().text("➕ Добавить фильтр", "filter_add");

  return keyboard;
}

/**
 * Клавиатура управления фильтром
 */
export function createFilterManageKeyboard(filterId: number, isActive: boolean): InlineKeyboard {
  return new InlineKeyboard()
    .text("✏️ Редактировать", `filter_edit_${filterId}`)
    .text(isActive ? "⏸️ Пауза" : "▶️ Активировать", `filter_toggle_${filterId}`)
    .row()
    .text("🗑️ Удалить", `filter_delete_${filterId}`)
    .row()
    .text("« Назад", "filters_list");
}

/**
 * Клавиатура для категорий (пошаговый мастер)
 */
export function createCategoriesKeyboard(selectedCategories: number[] = []): InlineKeyboard {
  const categories = [
    { id: 1, emoji: "🎨", name: "Дизайн" },
    { id: 2, emoji: "💻", name: "Разработка" },
    { id: 3, emoji: "✍️", name: "Тексты" },
    { id: 4, emoji: "📈", name: "SEO" },
    { id: 5, emoji: "📱", name: "SMM" },
    { id: 6, emoji: "🎬", name: "Аудио/Видео" },
    { id: 7, emoji: "💼", name: "Бизнес" },
  ];

  const keyboard = new InlineKeyboard();

  for (const cat of categories) {
    const isSelected = selectedCategories.includes(cat.id);
    const mark = isSelected ? "✅" : "⬜";
    keyboard.text(`${mark} ${cat.emoji} ${cat.name}`, `cat_toggle_${cat.id}`);
  }

  keyboard
    .row()
    .text("✅ Готово", "cat_done")
    .text("« Назад", "filters_list");

  return keyboard;
}

/**
 * Клавиатура для проекта (уведомление о новом заказе)
 */
export function createProjectKeyboard(projectId: number, kworkId: number): InlineKeyboard {
  return new InlineKeyboard()
    .text("🤖 Сгенерировать отклик", `gen_response_${kworkId}`)
    .row()
    .text("📝 Мой шаблон", `my_template_${kworkId}`)
    .row()
    .text("✅ Прочитано", `mark_read_${projectId}`)
    .text("❌ Пропустить", `skip_project_${projectId}`);
}

/**
 * Клавиатура для сгенерированного отклика
 */
export function createResponseKeyboard(draftId: number, kworkId: number): InlineKeyboard {
  return new InlineKeyboard()
    .text("✅ Отправить", `send_response_${draftId}`)
    .text("🔄 Перегенерировать", `regen_response_${draftId}`)
    .row()
    .text("✏️ Редактировать", `edit_response_${draftId}`)
    .text("🗑️ Удалить", `delete_response_${draftId}`)
    .row()
    .text("🌐 Открыть проект", `https://kwork.ru/exchange/projects/${kworkId}`);
}

/**
 * Клавиатура для перегенерации отклика
 */
export function createRegenResponseKeyboard(draftId: number): InlineKeyboard {
  return new InlineKeyboard()
    .text("📝 Быстрые правки", "regen_quick")
    .row()
    .text("🔁 Ещё раз", `regen_again_${draftId}`)
    .row()
    .text("❌ Отмена", `cancel_regen_${draftId}`);
}

/**
 * Клавиатура настроек
 */
export function createSettingsKeyboard(hasKwork: boolean): InlineKeyboard {
  return new InlineKeyboard()
    .text(hasKwork ? "🔓 Kwork: подключён" : "🔒 Kwork: не подключён", "kwork_connect")
    .row()
    .text("🌐 Язык", "settings_language")
    .text("🔔 Уведомления", "settings_notifications")
    .row()
    .text("📜 Логи", "settings_logs")
    .row()
    .text("« Назад", "start");
}

/**
 * Клавиатура подтверждения
 */
export function createConfirmKeyboard(confirmAction: string, cancelAction: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("✅ Подтвердить", confirmAction)
    .text("❌ Отмена", cancelAction);
}

/**
 * Клавиатура быстрой генерации (preset)
 */
export function createQuickToneKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("👔 Официально", "tone_formal")
    .text("😊 Дружелюбно", "tone_friendly")
    .row()
    .text("💼 Профессионально", "tone_professional")
    .row()
    .text("❌ Отмена", "cancel_tone");
}

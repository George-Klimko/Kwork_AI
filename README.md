# Kwork AI Bot

Telegram-бот для мониторинга биржи Kwork с AI-генерацией откликов через Google Gemini.

## 🚀 Возможности

- **Мониторинг биржи** — автоматическая проверка новых заказов каждые 5 минут
- **Гибкие фильтры** — настройка по категориям, ключевым словам, бюджету
- **AI-отклики** — генерация персонализированных откликов через Gemini 2.0
- **Перегенерация** — редактирование откликов по вашим правкам
- **Мультипользовательский** — поддержка неограниченного количества пользователей
- **Безопасность** — шифрование учётных данных Kwork (AES)

## 📋 Требования

- Node.js >= 18.0.0
- Telegram Bot Token (от [@BotFather](https://t.me/BotFather))
- Google Gemini API Key (от [Google AI Studio](https://aistudio.google.com/apikey))
- Аккаунт Kwork.ru (для подключения пользователями)

## ⚙️ Установка

### 1. Клонирование и установка зависимостей

```bash
cd Kwork_AI
npm install
```

### 2. Настройка переменных окружения

```bash
cp .env.example .env
```

Отредактируйте `.env`:

```env
# Telegram Bot Token (получить у @BotFather)
TELEGRAM_BOT_TOKEN=123456789:AAExampleToken

# Google Gemini API Key
GEMINI_API_KEY=AIzaSyAjsDpD-XXXXXXXXXXXXXXX

# Encryption Key (32+ символа)
# Сгенерировать: openssl rand -hex 32
ENCRYPTION_KEY=your_32_char_encryption_key_here

# Database URL (SQLite)
DATABASE_URL="file:./dev.db"

# Настройки мониторинга
MONITOR_INTERVAL_MINUTES=5
MONITOR_BATCH_SIZE=10
```

### 3. Инициализация базы данных

```bash
npm run db:push
```

### 4. Запуск

**Разработка (с авто-перезагрузкой):**
```bash
npm run dev
```

**Продакшен:**
```bash
npm run build
npm start
```

## 📱 Использование

### Команды бота

| Команда | Описание |
|---------|----------|
| `/start` | Главное меню, регистрация |
| `/filters` | Управление фильтрами поиска |
| `/status` | Статистика и статус бота |
| `/help` | Справка по командам |

### Создание фильтра

1. Нажмите `/filters` → **➕ Добавить фильтр**
2. Введите название (например, "Дизайн логотипов")
3. Выберите категории (🎨 Дизайн, 💻 Разработка, и т.д.)
4. Укажите ключевые слова (например: "логотип, брендинг")
5. Исключите ненужные слова (например: "3d, шаблон")
6. Настройте бюджет (от 1000 до 50000 ₽)
7. Выберите язык заказов (RU/EN/Любой)

### Генерация отклика

1. Бот присылает уведомление о новом заказе
2. Нажмите **🤖 Сгенерировать отклик**
3. AI создаст персонализированный текст
4. Варианты:
   - **✅ Отправить** — скопировать для отправки
   - **🔄 Перегенерировать** — внести правки
   - **✏️ Редактировать** — ручное редактирование

### Подключение Kwork

1. Нажмите **⚙️ Настройки** → **🔒 Kwork: не подключён**
2. Отправьте логин и пароль в формате: `login:password`
3. Данные будут зашифрованы и сохранены

## 🏗 Архитектура

```
src/
├── domain/                    # Domain Layer (бизнес-логика)
│   ├── entities.ts            # Entities & Value Objects
│   ├── repository-interfaces.ts
│   └── service-interfaces.ts
│
├── infrastructure/            # Infrastructure Layer
│   ├── database/prisma.ts     # Prisma Client
│   ├── encryption/            # Шифрование данных
│   ├── repositories/          # Prisma repositories
│   ├── kwork/                 # Kwork API Service
│   ├── gemini/                # Gemini AI Service
│   ├── monitor/               # Monitor Service (cron)
│   ├── notification/          # Notification Service
│   └── container.ts           # DI Container
│
├── interfaces/                # Interfaces Layer
│   └── bot/
│       ├── bot-service.ts     # Telegram Bot (grammY)
│       └── keyboards.ts       # Inline keyboards
│
└── index.ts                   # Entry point
```

### Принципы SOLID

- **SRP** — каждый класс отвечает за одну задачу
- **OCP** — открыт для расширения, закрыт для модификации
- **LSP** — подклассы заменяемы базовыми классами
- **ISP** — интерфейсы специфичны для клиентов
- **DIP** — зависимость от абстракций, не от деталей

## 🗄 База данных

### Таблицы

- **User** — пользователи бота
- **Filter** — фильтры поиска заказов
- **Project** — кэш проектов с Kwork
- **SentProject** — отправленные уведомления
- **ResponseDraft** — черновики откликов
- **AuditLog** — лог действий

### Миграции

```bash
# Создать новую миграцию
npm run db:migrate -- --name add_new_field

# Применить миграции
npm run db:migrate

# Открыть Prisma Studio
npm run db:studio
```

## 🔧 Конфигурация

### Переменные окружения

| Переменная | Обязательна | Описание |
|-----------|-------------|----------|
| `TELEGRAM_BOT_TOKEN` | ✅ | Токен Telegram бота |
| `GEMINI_API_KEY` | ✅ | API ключ Google Gemini |
| `ENCRYPTION_KEY` | ✅ | Ключ шифрования (32+ символа) |
| `DATABASE_URL` | ✅ | URL базы данных SQLite |
| `MONITOR_INTERVAL_MINUTES` | ❌ | Интервал проверки (по умолчанию 5) |
| `MONITOR_BATCH_SIZE` | ❌ | Размер пакета проектов (по умолчанию 10) |

## 📝 Скрипты

| Скрипт | Описание |
|--------|----------|
| `npm run dev` | Запуск в режиме разработки |
| `npm run build` | Компиляция TypeScript |
| `npm start` | Запуск продакшен версии |
| `npm run db:generate` | Генерация Prisma Client |
| `npm run db:migrate` | Применение миграций |
| `npm run db:push` | Push схемы в БД (dev) |
| `npm run db:studio` | Prisma Studio GUI |
| `npm run lint` | ESLint проверка |
| `npm run format` | Prettier форматирование |

## 🔐 Безопасность

- **Шифрование данных** — учётные данные Kwork шифруются AES-256
- **Хранение паролей** — только в зашифрованном виде в SQLite
- **Защита токенов** — токены не логируются и не сохраняются
- **Изоляция пользователей** — каждый пользователь видит только свои данные

## 🐛 Отладка

### Включение логов

```env
NODE_ENV=development
```

### Просмотр логов Prisma

```env
# В режиме development Prisma логирует запросы автоматически
```

### Проверка подключения

```bash
# Проверка БД
sqlite3 dev.db "SELECT * FROM User;"

# Проверка бота
curl "https://api.telegram.org/bot<YOUR_TOKEN>/getMe"
```

## 📦 Зависимости

### Основные

- `grammy` — Telegram Bot Framework
- `@google/generative-ai` — Google Gemini AI
- `kwork-api` — Kwork API клиент
- `@prisma/client` — ORM для работы с БД
- `node-cron` — Планировщик задач
- `crypto-js` — Шифрование данных
- `zod` — Валидация схем

### Dev

- `prisma` — Prisma CLI
- `tsx` — TypeScript execution
- `typescript` — TypeScript compiler
- `eslint` — Линтер
- `prettier` — Форматтер

## 📄 Лицензия

MIT

## 👨‍💻 Разработка

### Добавление нового функционала

1. Создайте entity в `domain/entities.ts`
2. Добавьте interface repository в `domain/repository-interfaces.ts`
3. Реализуйте repository в `infrastructure/repositories/`
4. Добавьте service interface в `domain/service-interfaces.ts`
5. Реализуйте service в `infrastructure/`
6. Добавьте handlers в `interfaces/bot/bot-service.ts`

### Тестирование

```bash
# Запуск тестов (если добавлены)
npm test
```

## 🆘 Поддержка

- **Документация grammY:** https://grammy.dev
- **Документация Prisma:** https://www.prisma.io/docs
- **Gemini API Docs:** https://ai.google.dev/docs
- **Kwork API:** (неофициальный) https://github.com/CrazyMan-IK/kwork-api

## 📝 Changelog

### v1.0.0 (2026-03-23)

- ✅ Начальная версия
- ✅ Мониторинг биржи Kwork
- ✅ AI-генерация откликов через Gemini
- ✅ Inline-клавиатуры
- ✅ Шифрование данных
- ✅ Мультипользовательский режим

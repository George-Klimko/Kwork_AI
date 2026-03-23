# 🚀 Быстрый старт Kwork AI Bot

## 1. Настройка переменных окружения

Откройте файл `.env` и заполните необходимые значения:

```env
# Telegram Bot Token - ПОЛУЧИТЬ У @BotFather
TELEGRAM_BOT_TOKEN=123456789:AAExampleToken

# Google Gemini API Key - ПОЛУЧИТЬ НА https://aistudio.google.com/apikey
GEMINI_API_KEY=AIzaSyAjsDpD-XXXXXXXXXXXXXXX

# Encryption Key (оставьте как есть или сгенерируйте новый)
ENCRYPTION_KEY=0123456789abcdef0123456789abcdef

# Database URL (не менять)
DATABASE_URL="file:./dev.db"

# Настройки мониторинга
MONITOR_INTERVAL_MINUTES=5
MONITOR_BATCH_SIZE=10
```

### Как получить TELEGRAM_BOT_TOKEN:
1. Откройте @BotFather в Telegram
2. Отправьте `/newbot`
3. Введите имя бота (например: `Kwork AI Assistant`)
4. Введите username бота (например: `kwork_ai_bot`)
5. Скопируйте полученный токен

### Как получить GEMINI_API_KEY:
1. Перейдите на https://aistudio.google.com/apikey
2. Войдите через Google аккаунт
3. Нажмите "Create API Key"
4. Скопируйте ключ

## 2. Установка зависимостей

```bash
npm install
```

## 3. Инициализация базы данных

```bash
npx prisma generate
npx prisma db push
```

## 4. Запуск бота

### Режим разработки (с авто-перезагрузкой):
```bash
npm run dev
```

### Продакшен режим:
```bash
npm run build
npm start
```

## 5. Проверка работы

После запуска вы увидите:
```
🚀 Starting Kwork AI Bot...
🔧 Initializing dependencies...
✅ Database connected
✅ All dependencies initialized
🤖 Starting Telegram bot...
✅ Bot started
🔍 Starting exchange monitor...
✅ Monitor started with interval 5 minutes
✅ Bot is running successfully!
```

## 6. Первое использование

1. Откройте вашего бота в Telegram
2. Нажмите `/start`
3. Создайте фильтр: `/filters` → `➕ Добавить фильтр`
4. Настройте параметры поиска
5. Бот начнёт мониторить биржу каждые 5 минут

## 📝 Основные команды

| Команда | Описание |
|---------|----------|
| `/start` | Главное меню |
| `/filters` | Управление фильтрами |
| `/status` | Статистика бота |
| `/help` | Справка |

## 🔧 Решение проблем

### Ошибка: "Environment variable not found"
- Проверьте, что файл `.env` существует и заполнен

### Ошибка: "Failed to connect to database"
- Убедитесь, что `DATABASE_URL` указан правильно
- Запустите `npx prisma db push`

### Бот не отвечает
- Проверьте токен в `.env`
- Убедитесь, что бот запущен (`npm run dev`)

### Ошибка авторизации Kwork
- Kwork может требовать проверку на бота
- Используйте прокси или попробуйте позже

## 📊 Структура проекта

```
Kwork_AI/
├── src/
│   ├── domain/              # Бизнес-логика
│   │   ├── entities.ts      # Entities и Value Objects
│   │   ├── repository-interfaces.ts
│   │   └── service-interfaces.ts
│   │
│   ├── infrastructure/      # Внешние зависимости
│   │   ├── config/          # Конфигурация
│   │   ├── database/        # Prisma
│   │   ├── encryption/      # Шифрование
│   │   ├── repositories/    # Репозитории
│   │   ├── kwork/           # Kwork API
│   │   ├── gemini/          # Gemini AI
│   │   ├── monitor/         # Мониторинг
│   │   └── notification/    # Уведомления
│   │
│   ├── interfaces/          # UI слой
│   │   └── bot/
│   │       ├── bot-service.ts
│   │       └── keyboards.ts
│   │
│   └── index.ts             # Точка входа
│
├── prisma/
│   └── schema.prisma        # Схема БД
│
├── .env                     # Переменные окружения
├── .env.example             # Пример
├── package.json
├── tsconfig.json
└── README.md
```

## 🎯 Архитектура SOLID

Проект следует принципам SOLID:

- **S (SRP)** — Каждый класс отвечает за одну задачу
- **O (OCP)** — Открыт для расширения, закрыт для модификации
- **L (LSP)** — Подклассы заменяемы базовыми классами
- **I (ISP)** — Интерфейсы специфичны для клиентов
- **D (DIP)** — Зависимость от абстракций, не от деталей

## 📚 Полезные ссылки

- [grammY документация](https://grammy.dev)
- [Prisma документация](https://www.prisma.io/docs)
- [Gemini API документация](https://ai.google.dev/docs)
- [Kwork API (неофициальный)](https://github.com/CrazyMan-IK/kwork-api)

## 💡 Советы

1. **Безопасность**: Никогда не коммитьте `.env` в git
2. **Продакшен**: Используйте PM2 или Docker для деплоя
3. **Логи**: Включите `NODE_ENV=development` для отладки
4. **Бэкапы**: Регулярно копируйте `dev.db`

## 🆘 Поддержка

Если возникли проблемы:
1. Проверьте логи в консоли
2. Убедитесь, что все переменные окружения заполнены
3. Перезапустите бота
4. Проверьте интернет-соединение

Удачи в использовании! 🎉

# Приём 2.0

**[Статус проекта и следующий шаг](docs/project/STATUS.md)** · [Решения](docs/project/DECISIONS.md) · [План](docs/project/ROADMAP.md) · [Запуски CI/CD](https://github.com/CQuann/priem2.0/actions)

Статический сайт для выбора вузов и программ поступления. Шаблоны Astro находятся в `src/pages` и `src/components`, данные о поступлении — в `src/data`. Файлы из `public` попадают в готовую сборку, включая `.htaccess` для SprintHost.

Для работы над проектом начните с [контекста проекта](docs/project/README.md). Там собраны текущее состояние, дорожная карта, принятые решения и правила данных. Порядок работы и обновления контекста описан в [AGENTS.md](AGENTS.md).

## Разработка

Используйте Node.js 22.23.4 или новее и npm 9.6.5 или новее. После клонирования репозитория запустите:

```sh
npm ci
npm run dev
```

Команда `npm run build` собирает сайт в папку `dist`. Команда `npm run preview` открывает результат сборки для проверки. Для публичной сборки задайте переменную `PUBLIC_SITE_URL=https://edu-traektoria.online`. Без неё сборка предназначена для просмотра и закрыта от индексации. Если основной домен меняется, обновите адрес в CI и правила в `public/.htaccess`.

## Сборка и публикация на SprintHost

GitHub Actions проверяет сборку на каждом pull request и после изменений в `main`. Успешная сборка `main` сохраняет `dist` в ZIP-артефакт `priem2.0-sprinthost`. Его можно скачать в **Actions → Build Astro site → успешный запуск ветки main → Artifacts**.

Этап **Deploy to SprintHost** отправляет ZIP на сервер и обновляет файлы в `domains/edu-traektoria.online/public_html/`. Перед копированием он сохраняет предыдущую версию в `~/.priem2-edu-traektoria.online.previous.tar.gz`. Файлы, отсутствующие в новом ZIP, остаются на сервере.

Для ручного запуска выберите **Run workflow** и ветку `main`. Переменная репозитория `SPRINTHOST_AUTO_DEPLOY=true` включает публикацию после каждого обновления `main`. Доступ к SprintHost хранится в настройках среды `production` в GitHub.


После копирования workflow сверяет главную, страницу обработки данных и sitemap по HTTPS с файлами архива и проверяет ответ 404. При расхождении релиз получает статус ошибки. Файлы текущей публикации остаются доступны на сервере.

Чтобы вернуть предыдущее содержимое сайта, создай PR с отменой изменений выпуска, дождись CI и опубликуй его через main. Если CI или GitHub недоступны, используй резервную копию SprintHost, указанную выше. Перед ручным восстановлением проверь содержимое архива и сохрани снимок текущего сайта. После возврата версии выполни ту же проверку публичных адресов.

## Проверка выпуска

Для проверки собранного сайта задайте основной домен в переменной окружения сборки. Скрипты запускаются из корня проекта, для проверки HTML нужен Python 3.

```sh
node tests/validate-catalog.mjs
node --experimental-strip-types --test tests/*.test.mjs
PUBLIC_SITE_URL=https://edu-traektoria.online PUBLIC_METRIKA_ENABLED=false npm run build
node tests/check-built.mjs
npm install --no-save --package-lock=false --ignore-scripts playwright-core@1.56.1
CHROME_BIN="$(command -v chromium || command -v google-chrome)" PUBLIC_SITE_URL=https://edu-traektoria.online node tests/browser-smoke.mjs
```

Браузерный тест проверяет статьи из проекта на узком экране, затем создаёт изолированную сборку с примерами статей и удаляет её после проверки. Основная папка dist не меняется. При обновлении SVGO проверьте, можно ли убрать закрепление css-what 8.1.0 в overrides, затем повторите npm audit и тесты.

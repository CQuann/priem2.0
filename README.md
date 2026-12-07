# Приём 2.0

Статический сайт для выбора вузов и программ поступления. Шаблоны Astro находятся в `src/pages` и `src/components`, данные о поступлении — в `src/data`. Файлы из `public` попадают в готовую сборку, включая `.htaccess` для SprintHost.

## Разработка

Используйте Node.js 22. После клонирования репозитория запустите:

```sh
npm ci
npm run dev
```

Команда `npm run build` собирает сайт в папку `dist`. Команда `npm run preview` открывает результат сборки для проверки. Для публичной сборки задайте переменную `PUBLIC_SITE_URL=https://edu-traektoria.online`. Без неё сборка предназначена для просмотра и закрыта от индексации. Если основной домен меняется, обновите адрес в CI и правила в `public/.htaccess`.

## Сборка и публикация на SprintHost

GitHub Actions проверяет сборку на каждом pull request и после изменений в `main`. Успешная сборка `main` сохраняет `dist` в ZIP-артефакт `priem2.0-sprinthost`. Его можно скачать в **Actions → Build Astro site → успешный запуск ветки main → Artifacts**.

Этап **Deploy to SprintHost** отправляет ZIP на сервер и обновляет файлы в `domains/edu-traektoria.online/public_html/`. Перед копированием он сохраняет предыдущую версию в `~/.priem2-edu-traektoria.online.previous.tar.gz`. Файлы, отсутствующие в новом ZIP, остаются на сервере.

Для ручного запуска выберите **Run workflow** и ветку `main`. Переменная репозитория `SPRINTHOST_AUTO_DEPLOY=true` включает публикацию после каждого обновления `main`. Доступ к SprintHost хранится в настройках среды `production` в GitHub.

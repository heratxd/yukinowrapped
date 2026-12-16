# Yukino Wrapped

> Проект на 100% вайб-код. Никакой архитектуры, только вайб, потоки сознания
> и ежесекундные правки по ощущениям.
> так выше от ии вставка, а ща от мя, 100% ии слоп проект 0 символов ручками
> воркали над этим: мой дот в гпт, потом заставил muse ember 1.1 доделывать грязную работку

Итоги года в Telegram — https://wrapped.yukino.my

Чистый статический фронт. Бэкенда, базы данных и аналитики нет: вся обработка
происходит в браузере пользователя, история его сообщений никуда не отправляется.

## Что умеет

- Импорт `result.json` из экспорта Telegram Desktop — считается локально в Web Worker (`worker.js`, `stats.js`)
- Вход в Telegram прямо из браузера (`/telegram/`, GramJS в бандле) — браузер
  соединяется напрямую с Telegram по WSS, читает все диалоги за выбранный год,
  сессия живёт только в памяти (`MemorySession`) и закрывается после работы
- Демо-режим с вымышленными данными (кнопка «Посмотреть пример»)
- Отчёт по годам: всего сообщений, отправлено всего, голосовых отправлено,
  кружков отправлено, отправлено в личных сообщениях / в группах /
  в каналах (от своего имени), чаты, активные дни, стрик, пик за день,
  бары по месяцам и сетка по часам (UTC)
- Экспорт карточки PNG 1080×1350

## Приватность

- Сервер только раздаёт статические файлы (Caddy `file_server`, см.
  [`deploy/Caddyfile.wrapped.snippet`](deploy/Caddyfile.wrapped.snippet)):
  входящая кука срезается (`request_header -Cookie`), на главной CSP
  `connect-src 'none'`, на `/telegram` connect разрешён только на
  `wss://*.web.telegram.org`
- Логин, код, пароль и QR никогда не проходят через сервер Yukino —
  GramJS работает напрямую с Telegram
  * Для входа по QR или коду укажи API ID и API hash своего приложения Telegram. Импорт экспорта и демо работают без них.
  (`api_id 2040`), которые есть в открытом исходнике Telegram Desktop.
  Личных секретов в репозитории нет
- Отдельная кнопка «В Stats» (только на `wrapped.yukino.my`, не в демо)
  по нажатию пользователя передаёт в `stats.yukino.my` через `postMessage`
  только агрегатную сводку за год: `year, total, chats, days, streak, peak,
  partial` и, если известен владелец, `sent`. Текст сообщений, имена и
  идентификаторы не передаются. Ту же сводку можно скачать JSON-файлом,
  stats при этом не задействован (`app.js`: `statsTransfer`)

## Как считается

Сводка формата `yukino-tg-wrapped/v2` (`stats.js`), reader принимает и v1.

- Экспорт: тип чата по `chat.type` (`personal_chat`/`bot_chat` → ЛС,
  `*_supergroup`/`private_group` → группа, `*_channel` → канал);
  голосовые — `media_type=voice_message`, кружки — `media_type=video_message`;
  в каналах засчитываются только свои сообщения (`from_id` = ты или
  подпись `author` с твоим именем/юзернеймом); чаты, где ты ничего не
  отправлял в этом году, в отчёт не попадают (каналы не фильтруются)
- GramJS: все диалоги за выбранный год без лимитов на число диалогов и
  сообщений (диалоги, где последнее сообщение старше года, пропускаются
  без запроса истории; broadcast-каналы, где ты не админ и не создатель,
  пропускаются целиком — своих постов там быть не может; очень крупные
  диалоги читаются квартальными срезами параллельно, остальные одним
  проходом; чтение идёт пулом из шести воркеров, при `FLOOD_WAIT` все
  воркеры встают на общую паузу, а диалог повторяется, если по нему ещё
  ничего не прочитано; крупные ЛС и группы сначала проверяются поиском
  с `from_id`=ты за выбранный год — если ты там ничего не отправлял,
  диалог пропускается целиком);
  боты пропускаются; голосовое — `message.voice`, кружок —
  `message.videoNote`; в каналах — только сообщения, где автор ты
  (`senderId` = ты, подпись `postAuthor` = твой юзернейм или
  отображаемое имя, или `out`).
  Ошибка чтения отдельного диалога не валит отчёт: диалог пропускается,
  сводка помечается `partial`

## Структура

- `index.html`, `app.js`, `stats.js`, `worker.js`, `style.css` — главная страница и отчёт
- `telegram/` — страница входа в Telegram и собранный бандл GramJS
  (`telegram.l10n1.bundle.js`, лицензионные уведомления — в
  `telegram.bundle.js.LICENSE.txt`)
- `deploy/Caddyfile.wrapped.snippet` — блок Caddy для домена (корень и заголовки)
- `install.sh` / `install.ps1` — установка одной командой (Linux/macOS и Windows)

Оба экрана доступны на русском, английском и упрощённом китайском. Выбор языка хранится в браузере.

Бандл входа опубликован в собранном виде; в этом репозитории пока нет исходников и конфигурации сборки, воспроизводящих именно эту версию.

## Быстрая установка

Linux / macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/heratxd/yukinowrapped/main/install.sh | sh
```

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/heratxd/yukinowrapped/main/install.ps1 | iex
```

Скачивает репозиторий с GitHub и раскладывает фронт в `/var/www/yukino-wrapped`
(на Windows — в `C:\inetpub\wwwroot\yukino-wrapped`, если есть, иначе в `%USERPROFILE%\yukino-wrapped`).
Настройка через env (`TARGET_DIR`, `DOMAIN`, `INSTALL_CADDY=1`):

| Переменная | По умолчанию | Что значит |
|---|---|---|
| `TARGET_DIR` | см. выше | Куда ставить файлы |
| `DOMAIN` | `wrapped.yukino.my` | Домен для блока Caddy |
| `INSTALL_CADDY=1` | — | Дописать блок в Caddyfile и провалидировать его (на Linux также перезагружается Caddy через systemctl, на macOS/Windows перезагрузка вручную) |

Примеры:

```bash
curl -fsSL https://raw.githubusercontent.com/heratxd/yukinowrapped/main/install.sh | DOMAIN=example.com INSTALL_CADDY=1 sh
```

```powershell
$env:DOMAIN = 'example.com'; $env:INSTALL_CADDY = '1'; irm https://raw.githubusercontent.com/heratxd/yukinowrapped/main/install.ps1 | iex
```

## Деплой

Скопировать файлы в корень сайта и подключить сниппет из
`deploy/Caddyfile.wrapped.snippet` (поменять `root` при необходимости),
`caddy validate` + reload. Нужны только GET/HEAD.

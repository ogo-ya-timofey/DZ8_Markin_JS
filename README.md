
## Технические изменения для задания №8

- добавлена обработка `X-Forwarded-Proto` для работы за reverse proxy Replit или заказчика;
- добавлено перенаправление HTTP на HTTPS с кодом 301 при наличии `X-Forwarded-Proto=http`;
- добавлены заголовки безопасности `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`;
- cookie `sessionId` выпускается с `HttpOnly`, `SameSite=Lax` и `Secure` при HTTPS-запросе;
- добавлен служебный маршрут `/health` для проверки состояния контейнера;
- добавлены автоматизированные тесты Jest/Supertest;
- добавлены `.replit` и `Dockerfile` для запуска контейнера.

## Запуск

```bash
npm install
npm start
```

Для Replit:

```bash
PORT=5000 node index.js
```

## Проверка

```bash
npm test
npm run check
```

## Маршруты

- `/` — главная страница и форма авторизации/перевода;
- `/login` — создание учебной cookie-сессии;
- `/transfer` — операция перевода;
- `/attacker` — демонстрационная страница CSRF-атаки;
- `/health` — техническая проверка состояния контейнера.

const express = require("express");
const cookieParser = require("cookie-parser");

const app = express();
const PORT = process.env.PORT || 3000;

const sessions = {};
const accounts = { user1: 1000, attacker: 0 };

app.set("trust proxy", 1);
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

function isHttpsRequest(req) {
  return req.secure || req.headers["x-forwarded-proto"] === "https";
}

function requireHttps(req, res, next) {
  const forwardedProto = req.headers["x-forwarded-proto"];

  if (forwardedProto && forwardedProto !== "https") {
    const host = req.headers.host || `localhost:${PORT}`;
    return res.redirect(301, `https://${host}${req.originalUrl}`);
  }

  return next();
}

function setSecurityHeaders(req, res, next) {
  if (isHttpsRequest(req)) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  return next();
}

function getUser(req) {
  const sessionId = req.cookies.sessionId;
  return sessionId ? sessions[sessionId] : undefined;
}

function createSessionId(username) {
  return `sess_${username}`;
}

function ensureAccount(username) {
  if (typeof accounts[username] !== "number") {
    accounts[username] = 1000;
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

app.use(requireHttps);
app.use(setSecurityHeaders);

app.get("/", (req, res) => {
  const username = getUser(req);

  if (!username) {
    return res.send(`
      <h1>Добро пожаловать!</h1>
      <p>Залогиньтесь для демонстрации работы cookie-сессии.</p>
      <form method="POST" action="/login">
        <input name="username" placeholder="Имя пользователя" value="user1">
        <button type="submit">Войти</button>
      </form>
      <p><a href="/attacker">Открыть страницу злоумышленника</a></p>
    `);
  }

  ensureAccount(username);

  return res.send(`
    <h1>Добро пожаловать, ${escapeHtml(username)}!</h1>
    <p>Баланс: ${accounts[username]} условных единиц</p>
    <form method="POST" action="/transfer">
      <input name="to" placeholder="Получатель" value="attacker">
      <input name="amount" placeholder="Сумма" value="100">
      <button type="submit">Перевести</button>
    </form>
    <p><a href="/attacker">Открыть страницу злоумышленника</a></p>
  `);
});

app.post("/login", (req, res) => {
  const username = String(req.body.username || "user1").trim() || "user1";
  const sessionId = createSessionId(username);

  sessions[sessionId] = username;
  ensureAccount(username);

  res.cookie("sessionId", sessionId, {
    httpOnly: true,
    sameSite: "Lax",
    secure: isHttpsRequest(req),
  });

  return res.redirect("/");
});

app.post("/transfer", (req, res) => {
  const username = getUser(req);

  if (!username) {
    return res.status(401).send("Не авторизован");
  }

  ensureAccount(username);

  const to = String(req.body.to || "").trim();
  const amount = Number.parseInt(req.body.amount, 10);

  if (!to) {
    return res.status(400).send("Получатель не указан");
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    return res.status(400).send("Некорректная сумма перевода");
  }

  if (accounts[username] < amount) {
    return res.status(400).send("Недостаточно средств");
  }

  ensureAccount(to);
  accounts[username] -= amount;
  accounts[to] += amount;

  console.log(`Transfer: ${username} -> ${to}, amount=${amount}`);

  return res.send(`
    <h1>Перевод выполнен!</h1>
    <p>${escapeHtml(username)} → ${escapeHtml(to)}, сумма: ${amount}</p>
    <p>Новый баланс ${escapeHtml(username)}: ${accounts[username]} условных единиц.</p>
    <p><a href="/">Вернуться на главную</a></p>
  `);
});

app.get("/attacker", (req, res) => {
  return res.send(`
    <h1>Фейковая страница</h1>
    <p>Через 1 секунду будет отправлена форма перевода.</p>
    <form id="exploitForm" method="POST" action="/transfer" style="display:none">
      <input type="hidden" name="to" value="attacker">
      <input type="hidden" name="amount" value="100">
    </form>
    <script>
      setTimeout(function () {
        document.getElementById("exploitForm").submit();
      }, 1000);
    </script>
  `);
});

app.get("/health", (req, res) => {
  return res.json({
    status: "ok",
    https: isHttpsRequest(req),
  });
});

app.use((req, res) => {
  return res.status(404).send("Страница не найдена");
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
  });
}

module.exports = app;
module.exports._internal = {
  accounts,
  sessions,
  isHttpsRequest,
  requireHttps,
};

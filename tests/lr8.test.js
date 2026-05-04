const request = require("supertest");
const app = require("../index");

describe("LR8 HTTPS container", () => {
  test("HTTP-запрос через proxy перенаправляется на HTTPS", async () => {
    const res = await request(app)
      .get("/")
      .set("Host", "company1.example")
      .set("X-Forwarded-Proto", "http");

    expect(res.statusCode).toBe(301);
    expect(res.headers.location).toBe("https://company1.example/");
  });

  test("HTTPS-запрос получает HSTS и базовые заголовки безопасности", async () => {
    const res = await request(app).get("/").set("X-Forwarded-Proto", "https");

    expect(res.statusCode).toBe(200);
    expect(res.headers["strict-transport-security"]).toContain("max-age=31536000");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["referrer-policy"]).toBe("no-referrer");
  });

  test("POST /transfer без сессии остается запрещенным", async () => {
    const res = await request(app)
      .post("/transfer")
      .set("X-Forwarded-Proto", "https")
      .send("to=attacker&amount=100");

    expect(res.statusCode).toBe(401);
    expect(res.text).toContain("Не авторизован");
  });

  test("POST /login при HTTPS выпускает secure cookie", async () => {
    const res = await request(app)
      .post("/login")
      .set("X-Forwarded-Proto", "https")
      .send("username=user1");

    expect(res.statusCode).toBe(302);
    const cookie = res.headers["set-cookie"].join("; ");
    expect(cookie).toContain("sessionId=sess_user1");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Secure");
  });

  test("после локального логина перевод выполняется", async () => {
    const agent = request.agent(app);

    await agent.post("/login").send("username=user1");

    const res = await agent.post("/transfer").send("to=attacker&amount=100");

    expect(res.statusCode).toBe(200);
    expect(res.text).toContain("Перевод выполнен");
    expect(res.text).toContain("user1 → attacker");
  });

  test("страница /attacker содержит скрытую форму CSRF", async () => {
    const res = await request(app)
      .get("/attacker")
      .set("X-Forwarded-Proto", "https");

    expect(res.statusCode).toBe(200);
    expect(res.text).toContain("exploitForm");
    expect(res.text).toContain("/transfer");
    expect(res.text).toContain("attacker");
  });
});

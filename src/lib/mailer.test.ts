import { afterEach, describe, expect, it, vi } from "vitest";
import { escapeHtml, resetPasswordEmail, verificationEmail } from "./emails";
import { createSender, emailPrintedToTerminal } from "./mailer";

const message = { to: "riya@example.com", subject: "Hi", text: "Plain", html: "<p>Plain</p>" };

describe("email templates", () => {
  it("escapes names in the HTML and keeps the link in both versions", () => {
    const email = verificationEmail({ name: '<img src=x onerror="x">', url: "https://lostbox.example/api/auth/verify-email?token=a&b=c" });
    expect(email.html).not.toContain("<img");
    expect(email.html).toContain("&lt;img");
    expect(email.html).toContain("token=a&amp;b=c");
    expect(email.text).toContain("https://lostbox.example/api/auth/verify-email?token=a&b=c");
  });

  it("says how long a reset link lasts", () => {
    const email = resetPasswordEmail({ name: "Riya S.", url: "https://lostbox.example/r" });
    expect(email.subject).toBe("Reset your Lostbox password");
    expect(email.text).toMatch(/1 hour/);
  });

  it("escapes every HTML-special character", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});

describe("createSender", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sends through Resend when a key and sender are set", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}", { status: 200 }));
    const send = createSender({ RESEND_API_KEY: "re_test", EMAIL_FROM: "Lostbox <hi@school.org>" }, fetchMock);
    await send(message);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer re_test" });
    expect(JSON.parse(String(init?.body))).toMatchObject({ from: "Lostbox <hi@school.org>", to: ["riya@example.com"] });
  });

  it("reports Resend errors instead of hiding them", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("domain not verified", { status: 403 }));
    const send = createSender({ RESEND_API_KEY: "re_test", EMAIL_FROM: "a@b.org" }, fetchMock);
    await expect(send(message)).rejects.toThrow(/HTTP 403.*domain not verified/);
  });

  it("needs a sender address with the key", () => {
    expect(() => createSender({ RESEND_API_KEY: "re_test" })).toThrow(/EMAIL_FROM/);
  });

  it("refuses to run in production without email set up", () => {
    expect(() => createSender({ NODE_ENV: "production" })).toThrow(/RESEND_API_KEY/);
  });

  it("prints emails to the terminal in development", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
    await createSender({ NODE_ENV: "development" })(message);
    expect(log.mock.calls[0]?.[0]).toContain("riya@example.com");
    expect(emailPrintedToTerminal({ NODE_ENV: "development" })).toBe(true);
    expect(emailPrintedToTerminal({ NODE_ENV: "development", RESEND_API_KEY: "re_x" })).toBe(false);
  });
});

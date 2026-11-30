import { describe, it, expect } from "vitest";
import { escapeHtml, buildConfirmationEmail, buildShippedEmail } from "@/lib/email-templates";

describe("escapeHtml", () => {
  it("escapes special chars", () => {
    expect(escapeHtml(`<script>"'&`)).toBe("&lt;script&gt;&quot;&#39;&amp;");
  });
});

describe("buildConfirmationEmail", () => {
  const order = {
    orderNumber: "JZ-ABC123",
    publicToken: "tok-1",
    subtotal: 1000,
    items: [{ name: "<script>", color: "red", size: "M", quantity: 1, unitPrice: 1000 }],
  };
  it("escapes item names in html", () => {
    const { html } = buildConfirmationEmail(order, "https://example.com");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });
  it("subject contains order number only, no customer input", () => {
    const o = { ...order, items: [{ ...order.items[0], name: "evil" }] };
    const { subject } = buildConfirmationEmail(o, "https://example.com");
    expect(subject).toBe("Your Jazz Store order JZ-ABC123");
  });
  it("html contains order link", () => {
    const { html } = buildConfirmationEmail(order, "https://example.com");
    expect(html).toContain("https://example.com/order/tok-1");
  });
  it("text version exists", () => {
    const { text } = buildConfirmationEmail(order, "https://example.com");
    expect(text.length).toBeGreaterThan(0);
  });
});

describe("buildShippedEmail", () => {
  const order = {
    orderNumber: "JZ-ABC123",
    publicToken: "tok-1",
    subtotal: 1000,
    items: [{ name: "Tee", color: "red", size: "M", quantity: 1, unitPrice: 1000 }],
    courier: `<b>`,
    trackingNumber: `x"y`,
  };
  it("escapes courier and tracking", () => {
    const { html } = buildShippedEmail(order, "https://example.com");
    expect(html).toContain("&lt;b&gt;");
    expect(html).toContain("x&quot;y");
  });
});
import { formatPrice } from "@/data/products";

export function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface OrderEmailInput {
  orderNumber: string | null;
  publicToken: string | null;
  subtotal: number | string;
  discountTotal?: number | string;
  promoCode?: string | null;
  items: Array<{
    name: string;
    color: string;
    size: string;
    quantity: number;
    unitPrice: number | string;
  }>;
  courier?: string | null;
  trackingNumber?: string | null;
}

function renderItems(order: OrderEmailInput): { html: string; text: string } {
  let html = "";
  let text = "";
  for (const item of order.items) {
    const line = `${item.name} (${item.color} / ${item.size}) x ${item.quantity} - ${formatPrice(
      Number(item.unitPrice) * item.quantity
    )}`;
    html += `<li>${escapeHtml(item.name)} (${escapeHtml(item.color)} / ${escapeHtml(item.size)}) x ${item.quantity} - ${escapeHtml(
      formatPrice(Number(item.unitPrice) * item.quantity)
    )}</li>`;
    text += `- ${line}\n`;
  }
  return { html: `<ul>${html}</ul>`, text };
}

export function buildConfirmationEmail(
  order: OrderEmailInput,
  siteUrl: string
): { subject: string; html: string; text: string } {
  const ref = order.orderNumber ?? "";
  const subject = `Your Jazz Store order ${ref}`.trim();
  const { html: itemsHtml, text: itemsText } = renderItems(order);
  const link = `${siteUrl}/order/${order.publicToken ?? ""}`;
  const discount = Number(order.discountTotal ?? 0);
  const total = Number(order.subtotal) - discount;
  const html = `<h1>Order confirmed</h1>
<p>Thank you for your order ${escapeHtml(ref)}.</p>
${itemsHtml}
${discount > 0 ? `<p>Discount${order.promoCode ? ` (${escapeHtml(order.promoCode)})` : ""}: -${escapeHtml(formatPrice(discount))}</p>` : ""}
<p>Total: ${escapeHtml(formatPrice(total))}</p>
<p>Payment: Cash on Delivery</p>
<p><a href="${escapeHtml(link)}">View your order</a></p>`;
  const text = `Order confirmed\n\nThank you for your order ${ref}.\n\n${itemsText}\n${
    discount > 0 ? `Discount${order.promoCode ? ` (${order.promoCode})` : ""}: -${formatPrice(discount)}\n` : ""
  }Total: ${formatPrice(total)}\nPayment: Cash on Delivery\nView your order: ${link}\n`;
  return { subject, html, text };
}

export function buildShippedEmail(
  order: OrderEmailInput,
  siteUrl: string
): { subject: string; html: string; text: string } {
  const ref = order.orderNumber ?? "";
  const subject = `Your Jazz Store order ${ref} has shipped`.trim();
  const { html: itemsHtml, text: itemsText } = renderItems(order);
  const link = `${siteUrl}/order/${order.publicToken ?? ""}`;
  const courier = order.courier ?? "";
  const tracking = order.trackingNumber ?? "";
  const html = `<h1>Your order has shipped</h1>
<p>Order ${escapeHtml(ref)} is on its way.</p>
<p>Courier: ${escapeHtml(courier)}</p>
<p>Tracking: ${escapeHtml(tracking)}</p>
${itemsHtml}
<p>Total: ${escapeHtml(formatPrice(Number(order.subtotal)))}</p>
<p><a href="${escapeHtml(link)}">View your order</a></p>`;
  const text = `Your order has shipped\n\nOrder ${ref} is on its way.\nCourier: ${courier}\nTracking: ${tracking}\n\n${itemsText}\nTotal: ${formatPrice(
    Number(order.subtotal)
  )}\nView your order: ${link}\n`;
  return { subject, html, text };
}
/**
 * whatsappBuilder.js — genera el ticket de texto y el enlace wa.me.
 * Todo el contenido se codifica con URLSearchParams (UTF-8), por lo que
 * acentos, ñ, emojis y saltos de línea llegan intactos a WhatsApp.
 */

import { contact, store, formatCurrency } from "../config/store.config.js";
import { normalizePhone, formatOrderDate } from "./format.js";

const LINE = "─────────────────";

const PAYMENT_ICONS = {
  cash: "💵",
  card: "💳",
  transfer: "🏦",
};
const MODE_ICONS = {
  "dine-in": "🍽️",
  pickup: "🛍️",
  delivery: "🚚",
};

/** Frase corta de la modalidad: "Mesa T3", "Para llevar · 18:40", … */
export function describeDestination(draft = {}) {
  const { mode } = draft;
  if (mode === "dine-in") {
    return draft.table ? `Mesa ${draft.table}` : "En mesa";
  }
  if (mode === "pickup") {
    return draft.pickupSlot
      ? `Para llevar · ${draft.pickupSlot}`
      : "Para llevar";
  }
  if (mode === "delivery") {
    return draft.address ? `A domicilio · ${draft.address}` : "A domicilio";
  }
  return "";
}

/** Lista de opciones de una línea: "Mediano 12 oz · Leche de avena · Oreo" */
export function describeLineOptions(item) {
  const parts = [];
  if (item.sizeLabel) parts.push(item.sizeLabel);
  if (item.milkLabel) parts.push(`Leche: ${item.milkLabel}`);
  if (item.toppingLabels?.length)
    parts.push(`Toppings: ${item.toppingLabels.join(", ")}`);
  if (item.syrupLabels?.length)
    parts.push(`Jarabes: ${item.syrupLabels.join(", ")}`);
  if (item.extraLabels?.length)
    parts.push(`Extras: ${item.extraLabels.join(", ")}`);
  return parts;
}

/**
 * Construye el mensaje completo.
 * @param {object} params
 * @param {Array}  params.items    líneas del carrito
 * @param {object} params.totals   salida de useCart().totals
 * @param {object} params.draft    modalidad de entrega + datos del cliente
 * @param {object} params.order    { code, date }
 * @returns {string}
 */
export function buildTicket({
  items = [],
  totals = {},
  draft = {},
  order = {},
}) {
  const code = order.code || "SH-" + Math.floor(1000 + Math.random() * 9000);
  const date = order.date || new Date();
  const modeIcon = MODE_ICONS[draft.mode] || "📦";
  const payIcon = PAYMENT_ICONS[draft.payment] || "💵";

  const out = [];
  out.push(`*Nuevo pedido · ${store.name}*`);
  out.push(`Pedido *#${code}* · ${formatOrderDate(date)}`);
  out.push(LINE);
  out.push(
    `${modeIcon} *Entrega:* ${describeDestination(draft) || "Por confirmar"}`,
  );

  if (draft.mode === "delivery" && draft.neighborhood) {
    out.push(`\u2691\uFE0F *Referencias:* ${draft.neighborhood}`);
  }
  if (draft.name) out.push(`\u263A\uFE0F *Cliente:* ${draft.name}`);
  if (draft.phone) out.push(`\u260E\uFE0F *Teléfono:* ${draft.phone}`);

  out.push(LINE);
  out.push("*Tu pedido*");

  items.forEach((item, index) => {
    out.push(
      `${index + 1}. *${item.quantity}× ${item.name}* — ${formatCurrency(item.lineTotal)}`,
    );
    const options = describeLineOptions(item);
    if (options.length) {
      out.push(`   ${options.join("\n   ")}`);
    }
    if (item.notes) out.push(`   \u270F\uFE0F _${item.notes}_`);
  });

  out.push(LINE);
  out.push(`Subtotal: ${formatCurrency(totals.subtotal)}`);
  if (totals.deliveryFee > 0) {
    out.push(`Envío: ${formatCurrency(totals.deliveryFee)}`);
  }
  if (totals.deliveryFee === 0 && draft.mode === "delivery") {
    out.push("Envío: Gratis");
  }
  if (totals.savings > 0) {
    out.push(
      `Descuento por toppings incluidos: −${formatCurrency(totals.savings)}`,
    );
  }
  out.push(`*TOTAL A PAGAR: ${formatCurrency(totals.total)}*`);

  out.push(LINE);
  out.push(`${payIcon} *Pago:* En persona al recibir`);
  if (draft.orderNotes)
    out.push(`\u270F\uFE0F *Notas del pedido:* ${draft.orderNotes}`);

  if (draft.mode === "dine-in" && draft.table) {
    out.push(LINE);
    out.push(
      "🙏 ¡Gracias! Te avisamos cuando tu pedido esté en camino a la mesa.",
    );
  } else if (draft.mode === "delivery") {
    out.push(LINE);
    out.push(
      "🙏 ¡Gracias! Confirmamos la dirección y el tiempo de entrega por este chat.",
    );
  } else {
    out.push(LINE);
    out.push(
      "🙏 ¡Gracias! Te avisamos en cuanto tu pedido esté listo para recoger.",
    );
  }

  return out.join("\n");
}

/**
 * Enlace de WhatsApp con el mensaje ya codificado en UTF-8.
 * @param {string} message
 * @param {string} [phone] número internacional sin signos; por defecto el de la config
 */
export function buildWhatsAppUrl(message, phone = contact.whatsapp) {
  const digits = normalizePhone(phone).replace(/\D/g, "");
  const params = new URLSearchParams({ text: message });
  return `https://wa.me/${digits}?${params.toString()}`;
}

/** Atajo: ticket + enlace en una sola llamada. */
export function buildOrderLink(params) {
  const message = buildTicket(params);
  return { message, url: buildWhatsAppUrl(message) };
}

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { store, contact, branding } from "../config/store.config.js";
import { formatCurrency } from "../utils/format.js";
import { useLockBodyScroll } from "../hooks/useLockBodyScroll.js";
import { Icon } from "./Icons.jsx";
import { FulfillmentSelector } from "./FulfillmentSelector.jsx";
import "../styles/CartDrawer.css";

const SPRING_PANEL = { type: "spring", stiffness: 300, damping: 34, mass: 0.9 };

/**
 * CartPanel — contenido del carrito. Se monta por cada apertura, por lo que el
 * estado de "ticket generado" y de errores visibles siempre empieza limpio.
 */
function CartPanel({ cart, onClose, sheetOpen }) {
  const reduceMotion = useReducedMotion();
  const panelRef = useRef(null);
  const [order, setOrder] = useState(null);
  const [showErrors, setShowErrors] = useState(false);

  const {
    items,
    totals,
    draft,
    mode,
    draftErrors,
    isDraftValid,
    updateQuantity,
    removeItem,
    clearCart,
  } = cart;

  /* El foco vive en una sola "capa" a la vez: si la hoja de producto se abre
     sobre el carrito, el carrito desactiva su listener y su trampa de foco. */
  useEffect(() => {
    if (sheetOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const raf = requestAnimationFrame(() => {
      panelRef.current
        ?.querySelector("[data-autofocus]")
        ?.focus({ preventScroll: true });
    });
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      cancelAnimationFrame(raf);
    };
  }, [sheetOpen, onClose]);

  const handleCheckout = () => {
    if (items.length === 0) return;
    if (!isDraftValid) {
      setShowErrors(true);
      const firstKey = Object.keys(draftErrors)[0];
      const target = panelRef.current?.querySelector(
        `[data-field-group="${firstKey}"]`,
      );
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const next = cart.buildOrder();
    setOrder(next);

    /* Se abre WhatsApp en pestaña nueva; si el navegador la bloquea,
       el usuario aún puede usar el botón manual que aparece debajo. */
    window.open(next.url, "_blank", "noopener,noreferrer");
  };

  const visibleErrors = showErrors ? draftErrors : {};

  return (
    <motion.div
      className="cart"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.button
        type="button"
        className="cart__scrim"
        aria-label="Cerrar carrito"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        tabIndex={-1}
      />

      <motion.aside
        ref={panelRef}
        className="cart__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        initial={reduceMotion ? false : { x: "100%" }}
        animate={{ x: 0 }}
        exit={reduceMotion ? { opacity: 0 } : { x: "100%" }}
        transition={reduceMotion ? { duration: 0.15 } : SPRING_PANEL}
      >
        <header className="cart__header">
          <div className="cart__header-text">
            <span className="eyebrow">
              <Icon name="cart" size={14} strokeWidth={2.2} />
              Tu pedido
            </span>
            <h2 id="cart-title" className="cart__title">
              {items.length === 0
                ? "Aún está vacío"
                : `${totals.itemCount} ${totals.itemCount === 1 ? "artículo" : "artículos"}`}
            </h2>
          </div>
          <button
            type="button"
            className="cart__close"
            onClick={onClose}
            aria-label="Cerrar"
            data-autofocus
          >
            <Icon name="close" size={20} strokeWidth={2.2} />
          </button>
        </header>

        {items.length === 0 ? (
          <div className="cart__empty">
            <span className="cart__empty-art" aria-hidden="true">
              <img
                src={branding.heroImage}
                alt=""
                className="cart__empty-img"
                width="64"
                height="64"
              />
            </span>
            <h3 className="cart__empty-title">
              Tu pedido empieza con algo dulce
            </h3>
            <p className="cart__empty-text">
              Explora el menú, personaliza tus favoritos y confirma tu pedido.
              Pagas al recibir.
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={onClose}
            >
              Ver el menú
              <Icon name="arrowRight" size={16} strokeWidth={2.4} />
            </button>
          </div>
        ) : (
          <>
            <div className="cart__scroll">
              {/* ------------------------- Líneas ------------------------- */}
              <ul className="cart__lines">
                <AnimatePresence initial={false}>
                  {items.map((item) => {
                    const details = [
                      item.sizeLabel,
                      item.milkLabel && `Leche ${item.milkLabel.toLowerCase()}`,
                      ...item.toppingLabels,
                      ...item.syrupLabels,
                      ...item.extraLabels,
                    ].filter(Boolean);

                    return (
                      <motion.li
                        key={item.id}
                        className="cart__line"
                        layout
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                        transition={{
                          duration: 0.24,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      >
                        <div className="cart__line-media">
                          <img
                            src={item.image}
                            alt=""
                            className="cart__line-img"
                          />
                        </div>

                        <div className="cart__line-body">
                          <div className="cart__line-top">
                            <h4 className="cart__line-name">{item.name}</h4>
                            <span className="cart__line-price price">
                              {formatCurrency(item.lineTotal)}
                            </span>
                          </div>

                          {details.length > 0 && (
                            <p className="cart__line-details">
                              {details.join(" · ")}
                            </p>
                          )}

                          {item.notes && (
                            <p className="cart__line-notes">
                              <Icon name="info" size={12} strokeWidth={2.2} />
                              {item.notes}
                            </p>
                          )}

                          <div className="cart__line-actions">
                            <div
                              className="cart__qty"
                              role="group"
                              aria-label={`Cantidad de ${item.name}`}
                            >
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, -1)}
                                aria-label={
                                  item.quantity === 1
                                    ? `Quitar ${item.name}`
                                    : `Quitar una unidad de ${item.name}`
                                }
                              >
                                <Icon
                                  name="minus"
                                  size={14}
                                  strokeWidth={2.6}
                                />
                              </button>
                              <span aria-live="polite">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, 1)}
                                aria-label={`Agregar una unidad de ${item.name}`}
                              >
                                <Icon name="plus" size={14} strokeWidth={2.6} />
                              </button>
                            </div>

                            <button
                              type="button"
                              className="cart__remove"
                              onClick={() => removeItem(item.id)}
                              aria-label={`Eliminar ${item.name}`}
                            >
                              <Icon name="trash" size={15} strokeWidth={1.9} />
                            </button>
                          </div>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>

              <div className="cart__tools">
                <button type="button" className="cart__link" onClick={() => { clearCart(); onClose(); }}>
                  Vaciar pedido
                </button>
                <span className="cart__tools-note">
                  <Icon name="clock" size={13} strokeWidth={2} />
                  Listo en {mode?.etaLabel || "unos minutos"}
                </span>
              </div>

              {/* ----------------------- Modalidad ----------------------- */}
              <div className="cart__section">
                <FulfillmentSelector
                  draft={draft}
                  errors={visibleErrors}
                  mode={mode}
                  setMode={cart.setMode}
                  updateDraft={cart.updateDraft}
                  totals={totals}
                />
              </div>

              {/* ------------------------ Totales ------------------------ */}
              <dl className="cart__totals">
                <div className="cart__total-row">
                  <dt>Subtotal</dt>
                  <dd>{formatCurrency(totals.subtotal)}</dd>
                </div>
                {totals.deliveryFee > 0 && (
                  <div className="cart__total-row">
                    <dt>Envío</dt>
                    <dd>{formatCurrency(totals.deliveryFee)}</dd>
                  </div>
                )}
                {draft.mode === "delivery" && totals.deliveryFee === 0 && (
                  <div className="cart__total-row cart__total-row--free">
                    <dt>Envío</dt>
                    <dd>Gratis</dd>
                  </div>
                )}
                <div className="cart__total-row cart__total-row--grand">
                  <dt>Total a pagar</dt>
                  <dd>{formatCurrency(totals.total)}</dd>
                </div>
              </dl>

              <p className="cart__pay-note">
                <Icon name="cash" size={15} strokeWidth={1.9} />
                {contact.serviceNote}
              </p>
            </div>

            {/* --------------------------- Footer --------------------------- */}
            <footer className="cart__footer">
              {order ? (
                <div className="cart__success">
                  <p className="cart__success-text">
                    <Icon name="check" size={16} strokeWidth={3} />
                    Pedido <strong>#{order.code}</strong> listo para enviar
                  </p>
                  <a
                    className="btn btn--wa btn--lg btn--block"
                    href={order.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Icon name="whatsapp" size={20} />
                    Enviar mensaje
                  </a>
                  <button
                    type="button"
                    className="cart__link cart__link--center"
                    onClick={onClose}
                  >
                    Seguir viendo el menú
                  </button>
                </div>
              ) : (
                <>
                  <div className="cart__footer-summary">
                    <span className="cart__footer-label">
                      {cart.destination || "Elige cómo recibirlo"}
                    </span>
                    <span className="cart__footer-total price">
                      {formatCurrency(totals.total)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn--wa btn--lg btn--block"
                    onClick={handleCheckout}
                  >
                    <Icon name="whatsapp" size={20} />
                    Confirmar pedido
                  </button>
                  <p className="cart__footer-hint">
                    {showErrors && !isDraftValid
                      ? "Completa los datos marcados para continuar."
                      : `Pagas en persona · ${store.shortTagline}`}
                  </p>
                </>
              )}
            </footer>
          </>
        )}
      </motion.aside>
    </motion.div>
  );
}

/**
 * CartDrawer — panel lateral (desktop) / bottom sheet (móvil) con el resumen
 * del pedido, la modalidad de entrega y el envío a WhatsApp.
 */
export function CartDrawer({ cart, open, onClose, sheetOpen = false }) {
  useLockBodyScroll(open);
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <CartPanel cart={cart} onClose={onClose} sheetOpen={sheetOpen} />
      )}
    </AnimatePresence>,
    document.body,
  );
}

export default CartDrawer;

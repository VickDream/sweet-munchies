import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  modifiers as defaultModifiers,
  formatCurrency,
} from "../config/store.config.js";
import { formatDelta, roundMoney } from "../utils/format.js";
import { useLockBodyScroll } from "../hooks/useLockBodyScroll.js";
import { Icon } from "./Icons.jsx";
import "../styles/ItemSheet.css";

const SPRING = { type: "spring", stiffness: 320, damping: 34, mass: 0.9 };

const toggle = (list, id, max) => {
  if (list.includes(id)) return list.filter((item) => item !== id);
  if (max && list.length >= max) return list;
  return [...list, id];
};

function availableOptionIds(ids, options) {
  return ids.filter((id) =>
    options.some(
      (option) => option.id === id && option.availableForOrder !== false,
    ),
  );
}

/** Estado inicial de personalización a partir de la config del producto. */
function buildInitialSelection(product, modifiers) {
  const initialVariant =
    product?.variants?.find((variant) => variant.availableForOrder !== false) ||
    product?.variants?.[0];
  const initialProduct = initialVariant || product;

  return {
    variantId: initialVariant?.id || "",
    sizeId: initialProduct?.sizes?.[0]?.id || "",
    milkId: initialProduct?.allowsMilk
      ? modifiers.milk.options[0]?.id || ""
      : "",
    toppingIds: initialProduct?.requiredToppingIds || [],
    syrupIds: [],
    extraIds: [],
    notes: "",
    quantity: 1,
  };
}

/**
 * ItemSheetPanel — contenido de la hoja. Se monta una sola vez por apertura,
 * así que su estado de personalización nace limpio sin efectos de reseteo.
 */
function ItemSheetPanel({
  product,
  modifiers,
  onClose,
  onAdd,
  suspended = false,
}) {
  const reduceMotion = useReducedMotion();
  const [selection, setSelection] = useState(() =>
    buildInitialSelection(product, modifiers),
  );
  const activeProduct =
    product.variants?.find((variant) => variant.id === selection.variantId) ||
    product.variants?.find((variant) => variant.availableForOrder !== false) ||
    product.variants?.[0] ||
    product;
  const [flash, setFlash] = useState(null);
  const sheetRef = useRef(null);
  const closeRef = useRef(null);

  useLockBodyScroll(true);

  useEffect(() => {
    setSelection((previous) => {
      const toppingIds = availableOptionIds(
        previous.toppingIds,
        modifiers.toppings.options,
      );
      const syrupIds = availableOptionIds(
        previous.syrupIds,
        modifiers.syrups.options,
      );
      const extraIds = availableOptionIds(
        previous.extraIds,
        modifiers.extras.options,
      );
      if (
        toppingIds.length === previous.toppingIds.length &&
        syrupIds.length === previous.syrupIds.length &&
        extraIds.length === previous.extraIds.length
      ) {
        return previous;
      }
      return { ...previous, toppingIds, syrupIds, extraIds };
    });
  }, [modifiers]);

  /* Foco inicial + restauración del foco al cerrar */
  useEffect(() => {
    if (suspended) return undefined;
    const previouslyFocused = document.activeElement;
    const raf = requestAnimationFrame(() => closeRef.current?.focus());
    return () => {
      cancelAnimationFrame(raf);
      if (previouslyFocused instanceof HTMLElement)
        previouslyFocused.focus({ preventScroll: true });
    };
  }, [suspended]);

  /* Escape para cerrar + trampa de foco simple. Se desactiva si hay otro
     overlay por encima para no robarle el teclado. */
  useEffect(() => {
    if (suspended) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !sheetRef.current) return;
      const focusable = sheetRef.current.querySelectorAll(
        'button:not([disabled]), [href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, suspended]);

  const toggleList = (key, id, max) => {
    setSelection((prev) => {
      if (
        key === "toppingIds" &&
        activeProduct.requiredToppingIds?.includes(id) &&
        prev[key].includes(id)
      ) {
        setFlash({
          key,
          message: "Este topping es obligatorio para esta presentación.",
        });
        return prev;
      }
      const next = toggle(prev[key], id, max);
      if (next === prev[key]) {
        setFlash({
          key,
          message: `Máximo ${max} en ${(key === "toppingIds" ? modifiers.toppings : modifiers.syrups).label.toLowerCase()}`,
        });
        return prev;
      }
      setFlash(null);
      return { ...prev, [key]: next };
    });
  };

  /* ------------------------------ Precio ------------------------------- */
  const pricing = useMemo(() => {
    const size = activeProduct.sizes?.find((s) => s.id === selection.sizeId);
    const sizeDelta = size?.priceDelta || 0;
    const milk = activeProduct.allowsMilk
      ? modifiers.milk.options.find((option) => option.id === selection.milkId)
      : null;
    const milkDelta = milk?.priceDelta || 0;

    const freeToppings =
      activeProduct.freeToppings !== undefined
        ? activeProduct.freeToppings
        : modifiers.toppings.freeCount || 0;
    const freeSyrups =
      activeProduct.freeSyrups !== undefined
        ? activeProduct.freeSyrups
        : modifiers.syrups.freeCount || 0;

    const toppings = availableOptionIds(selection.toppingIds, modifiers.toppings.options).reduce(
      (sum, id, index) =>
        index < freeToppings
          ? sum
          : sum +
            (modifiers.toppings.options.find((o) => o.id === id)?.priceDelta ||
              0),
      0,
    );
    const syrups = availableOptionIds(selection.syrupIds, modifiers.syrups.options).reduce(
      (sum, id, index) =>
        index < freeSyrups
          ? sum
          : sum +
            (modifiers.syrups.options.find((o) => o.id === id)?.priceDelta ||
              0),
      0,
    );
    const extras = availableOptionIds(selection.extraIds, modifiers.extras.options).reduce(
      (sum, id) =>
        sum +
        (modifiers.extras.options.find((o) => o.id === id)?.priceDelta || 0),
      0,
    );

    const unit = roundMoney(
      (Number(activeProduct.price) || 0) +
        sizeDelta +
        milkDelta +
        toppings +
        syrups +
        extras,
    );
    return {
      sizeDelta,
      milkDelta,
      toppings,
      syrups,
      extras,
      unit,
      total: roundMoney(unit * selection.quantity),
    };
  }, [activeProduct, modifiers, selection]);

  /* ----------------------------- Submit -------------------------------- */
  const handleSubmit = (event) => {
    event.preventDefault();
    const toppingIds = availableOptionIds(
      selection.toppingIds,
      modifiers.toppings.options,
    );
    const syrupIds = availableOptionIds(
      selection.syrupIds,
      modifiers.syrups.options,
    );
    const extraIds = availableOptionIds(
      selection.extraIds,
      modifiers.extras.options,
    );
    if (
      !activeProduct.availableForOrder ||
      activeProduct.requiredToppingIds?.some((id) => !toppingIds.includes(id))
    ) {
      return;
    }
    const size = activeProduct.sizes?.find((s) => s.id === selection.sizeId);

    onAdd({
      productId: activeProduct.id,
      sizeId: selection.sizeId,
      milkId: activeProduct.allowsMilk ? selection.milkId : "",
      toppingIds: activeProduct.allowsToppings ? toppingIds : [],
      syrupIds: activeProduct.allowsSyrups ? syrupIds : [],
      extraIds: activeProduct.allowsExtras ? extraIds : [],
      notes: selection.notes,
      quantity: selection.quantity,
      sizeLabel: size?.label || "",
    });
    onClose();
  };

  return (
    <motion.div
      className="itemsheet"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.button
        type="button"
        className="itemsheet__scrim"
        aria-label="Cerrar detalle del producto"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24 }}
        tabIndex={-1}
      />

      <motion.div
        ref={sheetRef}
        className="itemsheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="itemsheet-title"
        aria-describedby="itemsheet-desc"
        initial={reduceMotion ? false : { y: "100%", opacity: 0.6 }}
        animate={{ y: 0, opacity: 1 }}
        exit={reduceMotion ? { opacity: 0 } : { y: "100%", opacity: 0.6 }}
        transition={reduceMotion ? { duration: 0.15 } : SPRING}
      >
        <form className="itemsheet__form" onSubmit={handleSubmit}>
          <button
            ref={closeRef}
            type="button"
            className="itemsheet__close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <Icon name="close" size={20} strokeWidth={2.2} />
          </button>

          <div className="itemsheet__scroll">
            <header className="itemsheet__hero">
              <div className="itemsheet__hero-media">
                <img
                  src={activeProduct.image}
                  alt=""
                  className="itemsheet__hero-img"
                />
              </div>
              <div className="itemsheet__hero-info">
                {activeProduct.badge && (
                  <span className="itemsheet__badge">
                    {activeProduct.badge}
                  </span>
                )}
                <h2 id="itemsheet-title" className="itemsheet__title">
                  {product.name}
                </h2>
                <p id="itemsheet-desc" className="itemsheet__desc">
                  {product.description}
                </p>
                <div className="itemsheet__hero-meta">
                  <span className="itemsheet__base-price">
                    {formatCurrency(activeProduct.price)}
                  </span>
                  {activeProduct.prepTime && (
                    <span className="itemsheet__prep">
                      <Icon name="clock" size={13} strokeWidth={2} />
                      {activeProduct.prepTime} aprox.
                    </span>
                  )}
                </div>
              </div>
            </header>

            {product.variants?.length > 1 && (
              <fieldset className="itemsheet__group">
                <legend className="itemsheet__legend">
                  <span className="itemsheet__legend-title">
                    {product.variantSelectorLabel || "Elige el sabor"}
                  </span>
                  <span className="itemsheet__legend-hint">Obligatorio</span>
                </legend>
                <div className="itemsheet__options">
                  {product.variants.map((variant) => (
                    <label
                      key={variant.id}
                      className="itemsheet__option"
                      data-selected={selection.variantId === variant.id}
                    >
                      <input
                        type="radio"
                        name={`${product.id}-variant`}
                        className="sr-only"
                        value={variant.id}
                        checked={selection.variantId === variant.id}
                        disabled={variant.availableForOrder === false}
                        onChange={() =>
                          setSelection((previous) => ({
                            ...previous,
                            variantId: variant.id,
                            sizeId: variant.sizes?.[0]?.id || "",
                            milkId: variant.allowsMilk ? previous.milkId : "",
                            toppingIds: variant.requiredToppingIds || [],
                            syrupIds: [],
                            extraIds: [],
                          }))
                        }
                      />
                      <span
                        className="itemsheet__option-mark"
                        aria-hidden="true"
                      >
                        <Icon name="check" size={13} strokeWidth={3} />
                      </span>
                      <span className="itemsheet__option-label">
                        {variant.variantLabel || variant.name}
                      </span>
                      <span className="itemsheet__option-price">
                        {variant.availableForOrder === false
                          ? variant.availabilityLabel || variant.priceLabel || "No disponible"
                          : formatCurrency(variant.price)}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {/* ---------------------------- Tamaño ---------------------------- */}
            {activeProduct.sizes?.length > 0 && (
              <fieldset className="itemsheet__group">
                <legend className="itemsheet__legend">
                  <span className="itemsheet__legend-title">
                    {activeProduct.sizes.length > 1
                      ? "Elige el tamaño"
                      : "Presentación"}
                  </span>
                  <span className="itemsheet__legend-hint">Obligatorio</span>
                </legend>
                <div className="itemsheet__options">
                  {activeProduct.sizes.map((size) => {
                    const delta = formatDelta(size.priceDelta);
                    return (
                      <label
                        key={size.id}
                        className="itemsheet__option"
                        data-selected={selection.sizeId === size.id}
                      >
                        <input
                          type="radio"
                          name="size"
                          className="sr-only"
                          value={size.id}
                          checked={selection.sizeId === size.id}
                          onChange={() =>
                            setSelection((prev) => ({
                              ...prev,
                              sizeId: size.id,
                            }))
                          }
                        />
                        <span
                          className="itemsheet__option-mark"
                          aria-hidden="true"
                        >
                          <Icon name="check" size={13} strokeWidth={3} />
                        </span>
                        <span className="itemsheet__option-label">
                          {size.label}
                        </span>
                        <span className="itemsheet__option-price">
                          {delta || "Incluido"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {/* ----------------------------- Leche ---------------------------- */}
            {activeProduct.allowsMilk && (
              <fieldset className="itemsheet__group">
                <legend className="itemsheet__legend">
                  <span className="itemsheet__legend-title">
                    {modifiers.milk.label}
                  </span>
                  <span className="itemsheet__legend-hint">
                    {modifiers.milk.helper}
                  </span>
                </legend>
                <div className="itemsheet__chips">
                  {modifiers.milk.options.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className="chip"
                      aria-pressed={selection.milkId === option.id}
                      onClick={() =>
                        setSelection((prev) => ({ ...prev, milkId: option.id }))
                      }
                    >
                      {option.label}
                      {formatDelta(option.priceDelta) && (
                        <span className="chip__meta">
                          {formatDelta(option.priceDelta)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {/* ---------------------------- Toppings -------------------------- */}
            {activeProduct.allowsToppings && (
              <fieldset className="itemsheet__group">
                <legend className="itemsheet__legend">
                  <span className="itemsheet__legend-title">
                    {modifiers.toppings.label}
                  </span>
                  <span className="itemsheet__legend-hint">
                    Hasta{" "}
                    {activeProduct.maxToppings ||
                      modifiers.toppings.options.length}
                    {(activeProduct.freeToppings ??
                    modifiers.toppings.freeCount)
                      ? ` · ${activeProduct.freeToppings ?? modifiers.toppings.freeCount} incluido${(activeProduct.freeToppings ?? modifiers.toppings.freeCount) > 1 ? "s" : ""}`
                      : ""}
                  </span>
                </legend>
                <div className="itemsheet__grid-options">
                  {modifiers.toppings.options.map((option) => {
                    const selected = selection.toppingIds.includes(option.id);
                    const isIncluded =
                      (activeProduct.freeToppings ??
                        modifiers.toppings.freeCount ??
                        0) >= (activeProduct.maxToppings || 1);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        className="itemsheet__tile"
                        aria-pressed={selected}
                        disabled={option.availableForOrder === false}
                        onClick={() =>
                          toggleList(
                            "toppingIds",
                            option.id,
                            activeProduct.maxToppings,
                          )
                        }
                      >
                        <span
                          className="itemsheet__tile-emoji"
                          aria-hidden="true"
                        >
                          {option.emoji}
                        </span>
                        <span className="itemsheet__tile-label">
                          {option.label}
                        </span>
                        <span className="itemsheet__tile-price">
                          {option.availableForOrder === false
                            ? option.availabilityLabel || "Agotado"
                            : isIncluded
                              ? "Incluido"
                              : formatDelta(option.priceDelta) || "Gratis"}
                        </span>
                        <span
                          className="itemsheet__tile-check"
                          aria-hidden="true"
                        >
                          <Icon name="check" size={12} strokeWidth={3} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {/* ----------------------------- Jarabes -------------------------- */}
            {activeProduct.allowsSyrups && (
              <fieldset className="itemsheet__group">
                <legend className="itemsheet__legend">
                  <span className="itemsheet__legend-title">
                    {modifiers.syrups.label}
                  </span>
                  <span className="itemsheet__legend-hint">
                    Hasta{" "}
                    {activeProduct.maxSyrups || modifiers.syrups.options.length}
                    {(activeProduct.freeSyrups ?? modifiers.syrups.freeCount)
                      ? ` · ${activeProduct.freeSyrups ?? modifiers.syrups.freeCount} incluido${(activeProduct.freeSyrups ?? modifiers.syrups.freeCount) > 1 ? "s" : ""}`
                      : ""}
                  </span>
                </legend>
                <div className="itemsheet__chips">
                  {modifiers.syrups.options.map((option) => {
                    const isIncluded =
                      (activeProduct.freeSyrups ??
                        modifiers.syrups.freeCount ??
                        0) >= (activeProduct.maxSyrups || 1);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        className="chip"
                        aria-pressed={selection.syrupIds.includes(option.id)}
                        disabled={option.availableForOrder === false}
                        onClick={() =>
                          toggleList(
                            "syrupIds",
                            option.id,
                            activeProduct.maxSyrups,
                          )
                        }
                      >
                        {option.label}
                        <span className="chip__meta">
                          {option.availableForOrder === false
                            ? option.availabilityLabel || "Agotado"
                            : isIncluded
                              ? "Incluido"
                              : formatDelta(option.priceDelta) || "Gratis"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {/* ------------------------------ Extras ------------------------- */}
            {activeProduct.allowsExtras && (
              <fieldset className="itemsheet__group">
                <legend className="itemsheet__legend">
                  <span className="itemsheet__legend-title">
                    {modifiers.extras.label}
                  </span>
                </legend>
                <div className="itemsheet__options">
                  {modifiers.extras.options.map((option) => {
                    const selected = selection.extraIds.includes(option.id);
                    return (
                      <label
                        key={option.id}
                        className="itemsheet__option itemsheet__option--check"
                        data-selected={selected}
                        data-unavailable={option.availableForOrder === false}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={selected}
                          disabled={option.availableForOrder === false}
                          onChange={() =>
                            setSelection((prev) => ({
                              ...prev,
                              extraIds: toggle(prev.extraIds, option.id),
                            }))
                          }
                        />
                        <span
                          className="itemsheet__option-mark"
                          aria-hidden="true"
                        >
                          <Icon name="check" size={13} strokeWidth={3} />
                        </span>
                        <span className="itemsheet__option-label">
                          {option.label}
                        </span>
                        <span className="itemsheet__option-price">
                          {option.availableForOrder === false
                            ? option.availabilityLabel || "Agotado"
                            : formatDelta(option.priceDelta) || "Gratis"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {/* ------------------------------ Notas -------------------------- */}
            <div className="itemsheet__group">
              <label className="field" htmlFor="item-notes">
                <span className="field__label">
                  {modifiers.notes.label}
                  <span className="field__hint">
                    {selection.notes.length}/{modifiers.notes.maxLength}
                  </span>
                </span>
                <textarea
                  id="item-notes"
                  rows={modifiers.notes.maxLines}
                  maxLength={modifiers.notes.maxLength}
                  value={selection.notes}
                  placeholder={modifiers.notes.helper}
                  onChange={(event) =>
                    setSelection((prev) => ({
                      ...prev,
                      notes: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
          </div>

          {/* ------------------------------ Footer -------------------------- */}
          <footer className="itemsheet__footer">
            <div
              className="itemsheet__stepper"
              role="group"
              aria-label="Cantidad"
            >
              <button
                type="button"
                className="itemsheet__step"
                onClick={() =>
                  setSelection((prev) => ({
                    ...prev,
                    quantity: Math.max(1, prev.quantity - 1),
                  }))
                }
                disabled={selection.quantity <= 1}
                aria-label="Quitar una unidad"
              >
                <Icon name="minus" size={16} strokeWidth={2.6} />
              </button>
              <span className="itemsheet__step-value" aria-live="polite">
                {selection.quantity}
              </span>
              <button
                type="button"
                className="itemsheet__step"
                onClick={() =>
                  setSelection((prev) => ({
                    ...prev,
                    quantity: Math.min(20, prev.quantity + 1),
                  }))
                }
                disabled={selection.quantity >= 20}
                aria-label="Agregar una unidad"
              >
                <Icon name="plus" size={16} strokeWidth={2.6} />
              </button>
            </div>

            <button
              type="submit"
              className="btn btn--primary btn--lg itemsheet__submit"
              disabled={!activeProduct.availableForOrder}
            >
              <span className="itemsheet__submit-text">
                {activeProduct.availableForOrder
                  ? `Agregar · ${formatCurrency(pricing.total)}`
                  : activeProduct.availabilityLabel || activeProduct.priceLabel || "No disponible"}
              </span>
              <Icon name="plus" size={18} strokeWidth={2.6} />
            </button>
          </footer>

          <AnimatePresence>
            {flash && (
              <motion.p
                className="itemsheet__flash"
                role="status"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                onAnimationComplete={() => {
                  window.setTimeout(() => setFlash(null), 2200);
                }}
              >
                <Icon name="info" size={14} strokeWidth={2.2} />
                {flash.message}
              </motion.p>
            )}
          </AnimatePresence>
        </form>
      </motion.div>
    </motion.div>
  );
}

/**
 * ItemSheet — hoja de personalización del producto.
 * Controla tamaño, leche, toppings, jarabes, extras, notas y cantidad, y
 * calcula el precio en vivo. Sheet en móvil y modal centrado en desktop.
 */
export function ItemSheet({
  product,
  modifiers = defaultModifiers,
  open,
  onClose,
  onAdd,
  suspended = false,
}) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && product && (
        <ItemSheetPanel
          key={product.id}
          product={product}
          modifiers={modifiers}
          onClose={onClose}
          onAdd={onAdd}
          suspended={suspended}
        />
      )}
    </AnimatePresence>,
    document.body,
  );
}

export default ItemSheet;

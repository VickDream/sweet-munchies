import { motion, useReducedMotion } from "framer-motion";
import { formatCurrency } from "../utils/format.js";
import { Icon } from "./Icons.jsx";
import "../styles/ProductCard.css";

/**
 * ProductCard — tarjeta de producto del catálogo.
 * Es presentacional: toda la lógica de carrito vive fuera (useCart).
 *
 * variants:
 *  - "default": tarjeta para la cuadrícula
 *  - "wide": fila horizontal para listas compactas
 *  - "featured": tarjeta destacada del carrusel superior
 */
export function ProductCard({
  product,
  quantity = 0,
  variant = "default",
  onSelect,
  index = 0,
}) {
  const reduceMotion = useReducedMotion();
  const lowestPrice = Math.min(
    Number(product.price) || 0,
    ...(product.sizes?.map(
      (size) => (Number(product.price) || 0) + size.priceDelta,
    ) || [Number(product.price) || 0]),
  );
  const hasVariants =
    (product.variants?.length || 0) > 1 || (product.sizes?.length || 0) > 1;
  const isUnavailable = product.variants?.length
    ? product.variants.every((variant) => variant.availableForOrder === false)
    : product.availableForOrder === false
  const isCustomizable =
    hasVariants ||
    product.allowsMilk ||
    product.allowsToppings ||
    product.allowsSyrups ||
    product.allowsExtras;

  const handleClick = () => onSelect?.(product);

  return (
    <motion.article
      className={`product-card product-card--${variant}`}
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.45,
        ease: [0.22, 1, 0.36, 1],
        delay: Math.min(index * 0.04, 0.24),
      }}
    >
      <button
        type="button"
        className="product-card__hit"
        onClick={handleClick}
        disabled={isUnavailable}
        aria-label={`${product.name}, ${product.priceLabel || `desde ${formatCurrency(lowestPrice)}`}. ${
          isCustomizable ? "Personalizable." : ""
        } Abrir detalle`}
      >
        <div className="product-card__media">
          <img
            className="product-card__img"
            src={product.image}
            alt=""
            loading={variant === "featured" ? "eager" : "lazy"}
            decoding="async"
          />
          {(product.availabilityLabel || product.badge) && (
            <span className="product-card__badge">{product.availabilityLabel || product.badge}</span>
          )}
          {product.prepTime && (
            <span className="product-card__prep">
              <Icon name="clock" size={13} strokeWidth={2} />
              {product.prepTime}
            </span>
          )}
          {isCustomizable && (
            <span className="product-card__custom">
              <Icon name="sliders" size={13} strokeWidth={2} />
              Personalizable
            </span>
          )}
        </div>

        <div className="product-card__body">
          <div className="product-card__head">
            <h3 className="product-card__name">{product.name}</h3>
            {quantity > 0 && (
              <span
                className="product-card__qty"
                aria-label={`${quantity} en el carrito`}
              >
                <Icon name="check" size={12} strokeWidth={3} />
                {quantity}
              </span>
            )}
          </div>

          <p className="product-card__desc">{product.description}</p>

          {product.tags?.length > 0 && (
            <ul className="product-card__tags" aria-label="Características">
              {product.tags.map((tag) => (
                <li key={tag} className="product-card__tag">
                  {tag}
                </li>
              ))}
            </ul>
          )}

          <div className="product-card__footer">
            <p className="product-card__price">
              {hasVariants && (
                <span className="product-card__from">desde </span>
              )}
              <span className="price">
                {product.priceLabel || formatCurrency(lowestPrice)}
              </span>
            </p>

            {!isUnavailable && (
              <span className="product-card__add" aria-hidden="true">
                <Icon name="plus" size={18} strokeWidth={2.4} />
              </span>
            )}
          </div>
        </div>
      </button>
    </motion.article>
  );
}

/** Bloque de acompañamientos: lista compacta de opciones incluidas. */
export function ProductCardMeta({ product }) {
  const sizeNote =
    (product.sizes?.length || 0) > 1
      ? `${product.sizes.length} tamaños`
      : product.sizes?.[0]?.label;

  return (
    <ul className="product-card__meta-list">
      {sizeNote && <li>{sizeNote}</li>}
      {product.allowsToppings && <li>Toppings</li>}
      {product.allowsSyrups && <li>Jarabes</li>}
      {product.allowsMilk && <li>Tipos de leche</li>}
    </ul>
  );
}

export default ProductCard;

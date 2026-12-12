import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  store,
  contact,
  branding,
  fulfillment,
} from "../config/store.config.js";
import { formatCurrency } from "../utils/format.js";
import { groupDrinkVariants } from "../utils/groupDrinkVariants.js";
import { useCart } from "../hooks/useCart.js";
import { CategoryNav } from "../components/CategoryNav.jsx";
import { ProductCard } from "../components/ProductCard.jsx";
import { ItemSheet } from "../components/ItemSheet.jsx";
import { CartDrawer } from "../components/CartDrawer.jsx";
import { Icon } from "../components/Icons.jsx";
import "../styles/MenuPage.css";

const EASE = [0.22, 1, 0.36, 1];

// Conserva las categorías para clasificar Sheets, pero no las muestra en la tienda.
const HIDDEN_CATEGORY_IDS = new Set();

/** Agrupa el catálogo por categoría respetando el orden de store.config. */
function groupByCategory(categories, products) {
  return categories.map((category) => ({
    ...category,
    items: products.filter((product) => product.categoryId === category.id),
  }));
}

export function MenuPage({ menu }) {
  const reduceMotion = useReducedMotion();
  const { categories, products, modifiers } = menu;
  const visibleCategories = useMemo(
    () =>
      categories.filter((category) => !HIDDEN_CATEGORY_IDS.has(category.id)),
    [categories],
  );
  const catalogProducts = useMemo(
    () => groupDrinkVariants(products),
    [products],
  );
  const cart = useCart({ products, modifiers });
  const groups = useMemo(
    () => groupByCategory(visibleCategories, catalogProducts),
    [visibleCategories, catalogProducts],
  );

  const [activeCategory, setActiveCategory] = useState(
    visibleCategories[0]?.id,
  );
  const [selectedProductId, setSelectedProductId] = useState(null);
  const selectedProduct =
    catalogProducts.find((product) => product.id === selectedProductId) || null;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const handleCartClose = useCallback(() => setCartOpen(false), []);
  const [toast, setToast] = useState(null);
  const [scrolled, setScrolled] = useState(false);

  const navRef = useRef(null);

  /* Ref estable (callback): cada re-render produce una función nueva, así que
     usando una función inline React llamaría al detach/attach en cada render. */
  const setNavRef = useCallback((node) => {
    navRef.current = node;
  }, []);
  const sectionRefs = useRef(new Map());
  const toastTimer = useRef(null);

  const regularGroups = groups.filter((group) =>
    group.items.some((item) => !item.featured),
  );

  const counts = useMemo(() => {
    return cart.items.reduce((acc, item) => {
      acc[item.categoryId] = (acc[item.categoryId] || 0) + item.quantity;
      return acc;
    }, {});
  }, [cart.items]);

  const quantityInCart = (product) =>
    product.variants
      ? product.variants.reduce(
          (total, variant) => total + cart.quantityOf(variant.id),
          0,
        )
      : cart.quantityOf(product.id);

  /* ------------------------------ Scroll-spy ------------------------------ */
  useEffect(() => {
    const sections = Array.from(sectionRefs.current.values()).filter(Boolean);
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.dataset?.category) {
          setActiveCategory(visible.target.dataset.category);
        }
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.2, 0.5] },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  /* Barra superior compacta al hacer scroll */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  /* ------------------------------ Acciones ------------------------------- */
  const scrollToCategory = (id) => {
    setActiveCategory(id);
    const section = sectionRefs.current.get(id);
    if (!section) return;
    /* El wrapper de la barra usa `display: contents` (altura 0), así que se
       mide el elemento real de la barra para no ocultar el título. */
    const navHeight =
      navRef.current?.querySelector(".category-nav")?.offsetHeight || 0;
    const headerHeight =
      document.querySelector(".menu-header")?.offsetHeight || 64;
    const top =
      section.getBoundingClientRect().top +
      window.scrollY -
      headerHeight -
      navHeight -
      12;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  };

  const openProduct = (product) => {
    setSelectedProductId(product.id);
    setSheetOpen(true);
  };

  const showToast = useCallback((payload) => {
    clearTimeout(toastTimer.current);
    setToast((prev) => ({ id: (prev?.id || 0) + 1, ...payload }));
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    const count = cart.unavailableItemCount;
    if (!count) return;
    showToast({
      title: "Carrito actualizado",
      text:
        count === 1
          ? "Se quitó un producto u opción que se agotó."
          : "Se actualizaron " + count + " artículos porque algún producto u opción se agotó.",
    });
    if (cart.items.length > 0 && count >= cart.items.length) {
      setCartOpen(false);
    }
  }, [cart.items, cart.unavailableItemCount, showToast]);

  const handleAddToCart = (line) => {
    cart.addItem(line);
    const product = products.find((item) => item.id === line.productId);
    showToast({
      title: `${product?.name || "Producto"} agregado`,
      text:
        line.quantity > 1
          ? `${line.quantity} piezas en tu pedido`
          : "Ya está en tu pedido",
      image: product?.image,
    });
  };

  /* Productos destacados: los que tienen `featured: true` */
  const featured = useMemo(
    () =>
      catalogProducts.filter(
        (product) =>
          product.featured && !HIDDEN_CATEGORY_IDS.has(product.categoryId),
      ),
    [catalogProducts],
  );

  return (
    <div className="menu-page">
      {/* =============================== Header =============================== */}
      <header className="menu-header" data-scrolled={scrolled}>
        <div className="menu-header__inner">
          <a
            className="menu-header__brand"
            href="#top"
            aria-label={`${store.name}, ir al inicio`}
          >
            <img
              className="menu-header__logo"
              src={branding.logoSrc}
              alt=""
              width="40"
              height="40"
            />
            <span className="menu-header__brand-text">
              <strong className="menu-header__name">{store.name}</strong>
              <span className="menu-header__tag">{store.shortTagline}</span>
            </span>
          </a>

          <nav className="menu-header__nav" aria-label="Accesos del menú">
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="menu-header__link"
                onClick={() => scrollToCategory(cat.id)}
              >
                {cat.name}
              </button>
            ))}
            {/* <a className="menu-header__link" href={contact.instagramUrl} target="_blank" rel="noopener noreferrer">
              <Icon name="instagram" size={16} strokeWidth={1.9} />
              <span className="sr-only">Instagram</span>
            </a> */}
          </nav>

          <button
            type="button"
            className="menu-header__cart"
            onClick={() => setCartOpen(true)}
            aria-label={
              cart.isEmpty
                ? "Abrir carrito vacío"
                : `Abrir carrito, ${cart.totals.itemCount} artículos`
            }
          >
            <Icon name="cart" size={19} strokeWidth={2} />
            <span className="menu-header__cart-label">
              {cart.isEmpty ? "Carrito" : formatCurrency(cart.totals.total)}
            </span>
            <AnimatePresence>
              {cart.totals.itemCount > 0 && (
                <motion.span
                  key={cart.totals.itemCount}
                  className="menu-header__cart-badge"
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 24 }}
                >
                  {cart.totals.itemCount}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </header>

      <main id="top">
        {/* ================================ Hero ================================ */}
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__inner">
            <div className="hero__copy">
              <motion.span
                className="hero__kicker"
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                <Icon name="sparkle" size={14} strokeWidth={2} />
                {branding.heroKicker}
              </motion.span>

              <motion.h1
                id="hero-title"
                className="hero__title"
                initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE, delay: 0.06 }}
              >
                {branding.heroTitle.split("\n").map((line, index) => (
                  <span key={line} className="hero__title-line">
                    {index === 1 ? <em>{line}</em> : line}
                  </span>
                ))}
              </motion.h1>

              <motion.p
                className="hero__desc"
                initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE, delay: 0.12 }}
              >
                {branding.heroDescription}
              </motion.p>

              <motion.ul
                className="hero__highlights"
                initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE, delay: 0.18 }}
              >
                {branding.heroHighlights.map((item) => (
                  <li key={item}>
                    <Icon name="check" size={13} strokeWidth={3} />
                    {item}
                  </li>
                ))}
              </motion.ul>

              <motion.div
                className="hero__actions"
                initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE, delay: 0.24 }}
              >
                <button
                  type="button"
                  className="btn btn--primary btn--lg"
                  onClick={() => scrollToCategory(categories[0]?.id)}
                >
                  Ver el menú
                  <Icon name="arrowRight" size={17} strokeWidth={2.4} />
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--lg"
                  onClick={() => setCartOpen(true)}
                >
                  <Icon name="cart" size={17} strokeWidth={2} />
                  Mi pedido
                </button>
              </motion.div>

              <motion.div
                className="hero__status"
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.34 }}
              >
                <span className="hero__status-dot" aria-hidden="true" />
                <span className="hero__status-text">
                  <strong>Abierto hoy</strong> · {contact.hours[0]?.time}
                </span>
                <span className="hero__status-sep" aria-hidden="true" />
                <span className="hero__status-text">{contact.address}</span>
              </motion.div>
            </div>

            <motion.div
              className="hero__art"
              initial={
                reduceMotion ? false : { opacity: 0, scale: 0.92, rotate: -3 }
              }
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}
            >
              <img
                className="hero__art-img"
                src={branding.heroImage}
                alt="Ilustración de un café con leche y una rebanada de pastel"
                width="400"
                height="400"
              />
              <motion.div
                className="hero__sticker hero__sticker--quote"
                initial={
                  reduceMotion ? false : { opacity: 0, y: 14, rotate: -8 }
                }
                animate={{ opacity: 1, y: 0, rotate: -4 }}
                transition={{ duration: 0.6, ease: EASE, delay: 0.45 }}
              >
                <Icon name="heart" size={14} strokeWidth={2} />
                {branding.heroQuote.split("\n").map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </motion.div>
              <motion.div
                className="hero__sticker hero__sticker--eta"
                initial={
                  reduceMotion ? false : { opacity: 0, y: 14, rotate: 8 }
                }
                animate={{ opacity: 1, y: 0, rotate: 3 }}
                transition={{ duration: 0.6, ease: EASE, delay: 0.55 }}
              >
                <Icon name="clock" size={15} strokeWidth={2.2} />
                <span>
                  <strong>{fulfillment.modes[0]?.etaLabel}</strong>
                  en mesa
                </span>
              </motion.div>
            </motion.div>
          </div>

          <ul className="hero__strip" aria-label="Cómo funciona">
            {fulfillment.heroQuickMode.steps.map((step, index) => (
              <li key={step} className="hero__strip-step">
                <span className="hero__strip-num">{index + 1}</span>
                {step}
              </li>
            ))}
          </ul>
        </section>

        {/* ============================== Destacados ============================== */}
        <section className="featured" aria-labelledby="featured-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">
                <Icon name="sparkle" size={13} strokeWidth={2.2} />
                Los favoritos de la casa
              </span>
              <h2 id="featured-title" className="section-head__title">
                Empieza por estos
              </h2>
            </div>
            <p className="section-head__note">
              Preparados al momento. Personaliza toppings, jarabes y tamaño en
              un toque.
            </p>
          </div>

          <div className="featured__track">
            {featured.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                variant="featured"
                index={index}
                quantity={quantityInCart(product)}
                onSelect={openProduct}
              />
            ))}
          </div>
        </section>

        {/* ============================== Catálogo =============================== */}
        <div ref={setNavRef} className="menu-catalog__nav">
          <CategoryNav
            categories={visibleCategories}
            activeId={activeCategory}
            onSelect={scrollToCategory}
            counts={counts}
          />
        </div>

        <div className="menu-catalog">
          {regularGroups.map((group) => (
            <section
              key={group.id}
              id={`panel-${group.id}`}
              className="catalog-section"
              data-category={group.id}
              ref={(node) => {
                if (node) sectionRefs.current.set(group.id, node);
                else sectionRefs.current.delete(group.id);
              }}
              aria-labelledby={`cat-${group.id}`}
            >
              <header className="catalog-section__head">
                <span className="catalog-section__icon" aria-hidden="true">
                  <img
                    src={group.image}
                    alt=""
                    className="catalog-section__img"
                    width="44"
                    height="44"
                    loading="lazy"
                  />
                </span>
                <div className="catalog-section__titles">
                  <h2 id={`cat-${group.id}`} className="catalog-section__title">
                    {group.name}
                  </h2>
                  <p className="catalog-section__blurb">{group.blurb}</p>
                </div>
                <span className="catalog-section__count">
                  {group.items.length}{" "}
                  {group.items.length === 1 ? "opción" : "opciones"}
                </span>
              </header>

              <div className="catalog-section__grid">
                {group.items.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={index}
                    quantity={quantityInCart(product)}
                    onSelect={openProduct}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* ============================== Cómo funciona =========================== */}
        <section className="how" aria-label="Cómo funciona">
          <div className="how__card">
            <div className="how__copy">
              <span className="eyebrow">
                <Icon name="send" size={13} strokeWidth={2.2} />
                Pide fácil y directo
              </span>
              {/* <h2 id="how-title" className="how__title">
                Sin apps, sin registro, sin pagar en línea
              </h2>*/}
              <p className="how__text">
                Arma tu pedido, elige mesa o para llevar y confirma en un toque.
                Recibimos tu ticket y tú <strong>pagas en persona</strong> al
                recibir.
              </p>
              <a
                className="btn btn--wa btn--lg how__cta"
                href={`https://wa.me/${contact.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="whatsapp" size={20} />
                Escríbenos · {contact.phoneDisplay}
              </a>
            </div>

            <ol className="how__steps">
              {fulfillment.heroQuickMode.steps.map((step, index) => (
                <li key={step} className="how__step">
                  <span className="how__step-num">{index + 1}</span>
                  <span className="how__step-text">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      {/* ================================ Footer ================================ */}
      {/* <footer className="site-footer">
        <div className="site-footer__inner">
          <div className="site-footer__brand">
            <img src={branding.logoSrc} alt="" width="44" height="44" className="site-footer__logo" />
            <div>
              <strong className="site-footer__name">{store.name}</strong>
              <p className="site-footer__tagline">{store.tagline}</p>
            </div>
          </div>

          <div className="site-footer__cols">
            <div className="site-footer__col">
              <h3 className="site-footer__col-title">Visítanos</h3>
              <p>{contact.address}</p>
              <a href={contact.mapsUrl} target="_blank" rel="noopener noreferrer">
                Ver en el mapa
              </a>
            </div>
            <div className="site-footer__col">
              <h3 className="site-footer__col-title">Horarios</h3>
              {contact.hours.map((slot) => (
                <p key={slot.days}>
                  {slot.days} · {slot.time}
                </p>
              ))}
            </div>
            Sección de contacto desactivada: el WhatsApp ya está en la barra
               superior, el hero y el bloque “Pedidos por WhatsApp”.
               Para reactivarla basta con quitar este comentario y el cierre.
            <div className="site-footer__col">
              <h3 className="site-footer__col-title">Contacto</h3>
              <a href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noopener noreferrer">
                <Icon name="whatsapp" size={15} />
                WhatsApp
              </a>
              <a href={contact.instagramUrl} target="_blank" rel="noopener noreferrer">
                <Icon name="instagram" size={15} strokeWidth={1.9} />
                {contact.instagram}
              </a>
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
            </div>
          </div>
        </div>

        <div className="site-footer__base">
          <span>
            © {new Date().getFullYear()} {store.legalName}
          </span>
          <span className="site-footer__note">{contact.serviceNote}</span>
        </div>
      </footer> */}

      {/* ============================ Barra móvil ============================= */}
      <AnimatePresence>
        {!cart.isEmpty && (
          <motion.div
            className="mobile-bar"
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 32 }}
          >
            <button
              type="button"
              className="mobile-bar__btn"
              onClick={() => setCartOpen(true)}
            >
              <span className="mobile-bar__count">{cart.totals.itemCount}</span>
              <span className="mobile-bar__text">
                <span className="mobile-bar__label">Ver mi pedido</span>
                <span className="mobile-bar__dest">
                  {cart.destination || "Elige entrega"}
                </span>
              </span>
              <span className="mobile-bar__total">
                {formatCurrency(cart.totals.total)}
              </span>
              <Icon name="arrowRight" size={18} strokeWidth={2.4} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Región viva única: el contenedor siempre existe, así que React no lo
          desmonta entre toasts consecutivos ni duplica anuncios. */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="add-toast"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
          >
            <p className="sr-only" role="status" aria-live="polite">
              {toast.title}. {toast.text}
            </p>
            <div className="add-toast__content" aria-hidden="true">
              {toast.image && (
                <img src={toast.image} alt="" className="add-toast__img" />
              )}
              <div className="add-toast__text">
                <strong>{toast.title}</strong>
                <span>{toast.text}</span>
              </div>
              <button
                type="button"
                className="add-toast__action"
                onClick={() => {
                  setToast(null);
                  setCartOpen(true);
                }}
              >
                Ver pedido
                <Icon name="arrowRight" size={14} strokeWidth={2.6} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================== Overlays =============================== */}
      <ItemSheet
        modifiers={modifiers}
        product={selectedProduct}
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onAdd={handleAddToCart}
        suspended={cartOpen}
      />

      <CartDrawer
        cart={cart}
        open={cartOpen}
        onClose={handleCartClose}
        sheetOpen={sheetOpen}
      />
    </div>
  );
}

export default MenuPage;

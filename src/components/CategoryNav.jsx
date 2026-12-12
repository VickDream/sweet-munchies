import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { categories as defaultCategories } from '../config/store.config.js'
import { Icon } from './Icons.jsx'
import '../styles/CategoryNav.css'

/**
 * CategoryNav
 * Barra de categorías con scroll horizontal (móvil), indicador animado tipo
 * "píldora líquida" (layoutId de Framer Motion) y resaltado por scroll-spy.
 * Es controlada: el padre decide la categoría activa.
 */
export function CategoryNav({ categories = defaultCategories, activeId, onSelect, counts = {} }) {
  const listRef = useRef(null)
  const itemRefs = useRef(new Map())
  const [indicator, setIndicator] = useState(null)

  /* Posición del indicador según la píldora activa (con soporte de resize). */
  useEffect(() => {
    const update = () => {
      const el = itemRefs.current.get(activeId);
      if (!el) return;
      setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
    };

    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [activeId]);

  /* Mantiene visible la píldora activa al hacer scroll-spy. */
  useEffect(() => {
    const list = listRef.current;
    const el = itemRefs.current.get(activeId);
    if (!list || !el) return;

    const listRect = list.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const padding = 16;

    if (
      elRect.left < listRect.left + padding ||
      elRect.right > listRect.right - padding
    ) {
      list.scrollTo({
        left: el.offsetLeft - list.clientWidth / 2 + el.offsetWidth / 2,
        behavior: "smooth",
      });
    }
  }, [activeId]);

  const handleKeyDown = (event, index) => {
    const keys = categories;
    let next = null;
    if (event.key === "ArrowRight") next = index + 1;
    if (event.key === "ArrowLeft") next = index - 1;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = keys.length - 1;
    if (next === null) return;
    event.preventDefault();
    const target = keys[(next + keys.length) % keys.length];
    onSelect(target.id);
    itemRefs.current.get(target.id)?.focus();
  };

  return (
    <div className="category-nav">
      <div
        className="category-nav__scroller"
        ref={listRef}
        role="tablist"
        aria-label="Categorías del menú"
      >
        {indicator && (
          <motion.span
            className="category-nav__indicator"
            aria-hidden="true"
            initial={false}
            animate={{ x: indicator.left, width: indicator.width }}
            transition={{
              type: "spring",
              stiffness: 420,
              damping: 36,
              mass: 0.7,
            }}
          />
        )}

        {categories.map((category, index) => {
          const isActive = category.id === activeId;
          return (
            <button
              key={category.id}
              ref={(node) => {
                if (node) itemRefs.current.set(category.id, node);
                else itemRefs.current.delete(category.id);
              }}
              type="button"
              role="tab"
              id={`nav-${category.id}`}
              aria-selected={isActive}
              aria-controls={`panel-${category.id}`}
              tabIndex={isActive ? 0 : -1}
              className="category-nav__pill"
              data-active={isActive}
              onClick={() => onSelect(category.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              <span className="category-nav__icon" aria-hidden="true">
                <img
                  src={category.image}
                  alt=""
                  className="category-nav__img"
                  width="28"
                  height="28"
                  loading="eager"
                />
              </span>
              <span className="category-nav__label">{category.name}</span>
              {counts[category.id] > 0 && (
                <span
                  className="category-nav__count"
                  aria-label={`${counts[category.id]} en el carrito`}
                >
                  {counts[category.id]}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default CategoryNav;

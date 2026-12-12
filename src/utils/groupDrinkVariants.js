const DRINK_FAMILY_LABELS = new Map([
  ["bebidas-calientes|con cafe", "Bebidas calientes con café"],
  ["bebidas-calientes|sin cafe", "Bebidas calientes sin café"],
  ["bebidas-frias|sodas italianas", "Sodas italianas"],
  ["bebidas-frias|iced latte (con cafe)", "Iced lattes con café"],
  ["bebidas-frias|iced latte (sin cafe)", "Iced lattes sin café"],
  ["bebidas-frias|frappes (base leche)", "Frappés base leche"],
  ["bebidas-frias|frappes (base agua)", "Frappés base agua e Icees"],
  ["bebidas-frias|base limonada", "Limonadas"],
  ["bebidas-frias|refreshers", "Refreshers"],
]);

function normalize(value = "") {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("es-MX")
    .replace(/\s+/g, " ")
    .trim();
}

function familyFor(product) {
  if (!product.subcategory) return null;
  const key = `${product.categoryId}|${normalize(product.subcategory)}`;
  const label = DRINK_FAMILY_LABELS.get(key);
  return label ? { key, label } : null;
}

function flavorLabel(name = "") {
  return name.split(/\s+-\s+/, 2)[1]?.trim() || name;
}

function makeFamilyProduct(family, products) {
  const variants = products.map((product) => ({
    ...product,
    variantLabel: flavorLabel(product.name),
  }));
  const available = variants.filter(
    (variant) => variant.availableForOrder !== false && Number.isFinite(Number(variant.price)),
  );
  const first = variants[0];

  return {
    ...first,
    id: `drink-family-${family.key.replace(/[^a-z0-9]+/g, "-")}`,
    name: family.label,
    description: `Elige entre ${variants.length} opciones al abrir esta bebida.`,
    price: available.length
      ? Math.min(...available.map((variant) => Number(variant.price)))
      : null,
    priceLabel: available.length ? "" : first.priceLabel,
    availableForOrder: available.length > 0,
    badge: null,
    tags: [`${variants.length} opciones`],
    featured: variants.some((variant) => variant.featured),
    variants,
  };
}

/** Agrupa las familias de bebidas de la hoja; los productos originales siguen siendo las variantes del carrito. */
export function groupDrinkVariants(products = []) {
  const families = new Map();

  for (const product of products) {
    const family = familyFor(product);
    if (!family) continue;
    if (!families.has(family.key)) families.set(family.key, { ...family, products: [] });
    families.get(family.key).products.push(product);
  }

  const emitted = new Set();
  return products.flatMap((product) => {
    const family = familyFor(product);
    if (!family) return [product];
    if (emitted.has(family.key)) return [];

    emitted.add(family.key);
    const group = families.get(family.key);
    return group.products.length > 1
      ? [makeFamilyProduct(group, group.products)]
      : group.products;
  });
}

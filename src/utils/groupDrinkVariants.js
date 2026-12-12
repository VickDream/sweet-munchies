const PRODUCT_FAMILIES = new Map([
  [
    "fresas con crema vaso chico",
    {
      key: "fresas-marquesitas|fresas-con-crema-portions",
      label: "Fresas con crema",
      selectorLabel: "Elige la presentación",
    },
  ],
  [
    "fresas con crema vaso grande",
    {
      key: "fresas-marquesitas|fresas-con-crema-portions",
      label: "Fresas con crema",
      selectorLabel: "Elige la presentación",
    },
  ],
  [
    "fresas con crema domo",
    {
      key: "fresas-marquesitas|fresas-con-crema-portions",
      label: "Fresas con crema",
      selectorLabel: "Elige la presentación",
    },
  ],
  [
    "fresas chicas marquesita",
    {
      key: "fresas-marquesitas|fresas-marquesitas-portions",
      label: "Fresas marquesitas",
      selectorLabel: "Elige la presentación",
    },
  ],
  [
    "fresas grandes marquesita",
    {
      key: "fresas-marquesitas|fresas-marquesitas-portions",
      label: "Fresas marquesitas",
      selectorLabel: "Elige la presentación",
    },
  ],
  [
    "fresas con chocolate vaso chico",
    {
      key: "fresas-marquesitas|fresas-con-chocolate-portions",
      label: "Fresas con chocolate",
      selectorLabel: "Elige la presentación",
    },
  ],
  [
    "fresas con chocolate vaso grande",
    {
      key: "fresas-marquesitas|fresas-con-chocolate-portions",
      label: "Fresas con chocolate",
      selectorLabel: "Elige la presentación",
    },
  ],
  [
    "marquesita sencilla",
    {
      key: "fresas-marquesitas|marquesitas-types",
      label: "Marquesitas",
      selectorLabel: "Elige tu marquesita",
    },
  ],
  [
    "marquesita con queso bola",
    {
      key: "fresas-marquesitas|marquesitas-types",
      label: "Marquesitas",
      selectorLabel: "Elige tu marquesita",
    },
  ],
]);

const POSTRES_PRODUCT_FAMILIES = new Map([
  [
    "minihotcakes individual 15 minis",
    {
      key: "postres-dulces|minihotcakes",
      label: "Minihotcakes",
      selectorLabel: "Elige tu porción",
    },
  ],
  [
    "minihotcakes para dos 25 minis",
    {
      key: "postres-dulces|minihotcakes",
      label: "Minihotcakes",
      selectorLabel: "Elige tu porción",
    },
  ],
  [
    "minihotcakes especiales estilo churro",
    {
      key: "postres-dulces|minihotcakes",
      label: "Minihotcakes",
      selectorLabel: "Elige tu porción",
    },
  ],
  [
    "minihotcakes especiales 15 minis estilo churro",
    {
      key: "postres-dulces|minihotcakes",
      label: "Minihotcakes",
      selectorLabel: "Elige tu porción",
    },
  ],
  [
    "donitas 5 piezas",
    {
      key: "postres-dulces|donitas",
      label: "Donitas",
      selectorLabel: "Elige la cantidad",
    },
  ],
  [
    "donitas 7 piezas",
    {
      key: "postres-dulces|donitas",
      label: "Donitas",
      selectorLabel: "Elige la cantidad",
    },
  ],
  [
    "donitas 10 piezas",
    {
      key: "postres-dulces|donitas",
      label: "Donitas",
      selectorLabel: "Elige la cantidad",
    },
  ],
  [
    "croissant nutella",
    {
      key: "postres-dulces|croissants",
      label: "Croissants",
      selectorLabel: "Elige el sabor",
    },
  ],
  [
    "croissant berries & cream",
    {
      key: "postres-dulces|croissants",
      label: "Croissants",
      selectorLabel: "Elige el sabor",
    },
  ],
  [
    "croissant cookies & cream",
    {
      key: "postres-dulces|croissants",
      label: "Croissants",
      selectorLabel: "Elige el sabor",
    },
  ],
  [
    "croissant choco banana",
    {
      key: "postres-dulces|croissants",
      label: "Croissants",
      selectorLabel: "Elige el sabor",
    },
  ],
  [
    "croissant paleta magnum",
    {
      key: "postres-dulces|croissants",
      label: "Croissants",
      selectorLabel: "Elige el sabor",
    },
  ],
  [
    "croissant nutella y paleta magnum",
    {
      key: "postres-dulces|croissants",
      label: "Croissants",
      selectorLabel: "Elige el sabor",
    },
  ],
]);

const PRODUCT_VARIANT_LABELS = new Map([
  ["fresas chicas marquesita", "Chicas"],
  ["fresas grandes marquesita", "Grandes"],
  ["marquesita sencilla", "Sencilla"],
  ["marquesita con queso bola", "Con queso bola"],
  ["minihotcakes individual 15 minis", "Individual (15 pzs)"],
  ["minihotcakes para dos 25 minis", "Para 2 (25 pzs)"],
  ["minihotcakes especiales estilo churro", "Especial (15 pzs estilo churro)"],
  [
    "minihotcakes especiales 15 minis estilo churro",
    "Especial (15 pzs estilo churro)",
  ],
  ["donitas 5 piezas", "5 pzs"],
  ["donitas 7 piezas", "7 pzs"],
  ["donitas 10 piezas", "10 pzs"],
  ["croissant nutella", "Nutella"],
  ["croissant berries & cream", "Berries & cream"],
  ["croissant cookies & cream", "Cookies & cream"],
  ["croissant choco banana", "Choco banana"],
  ["croissant paleta magnum", "Paleta magnum"],
  ["croissant nutella y paleta magnum", "Nutella & paleta magnum"],
]);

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

function normalizeProductName(value = "") {
  return normalize(value).replace(/[-()]/g, " ").replace(/\s+/g, " ").trim();
}

function familyFor(product) {
  const normalizedName = normalizeProductName(product.name);
  const strawberryFamily = PRODUCT_FAMILIES.get(normalizedName);
  if (product.categoryId === "fresas-marquesitas" && strawberryFamily) {
    return strawberryFamily;
  }

  const dessertFamily = POSTRES_PRODUCT_FAMILIES.get(normalizedName);
  if (product.categoryId === "postres-dulces" && dessertFamily) {
    return dessertFamily;
  }

  if (!product.subcategory) return null;
  const key = `${product.categoryId}|${normalize(product.subcategory)}`;
  const label = DRINK_FAMILY_LABELS.get(key);
  return label ? { key, label } : null;
}

function flavorLabel(name = "") {
  return (
    PRODUCT_VARIANT_LABELS.get(normalizeProductName(name)) ||
    name.match(/\(([^)]+)\)/)?.[1].trim() ||
    name.split(/\s+-\s+/, 2)[1]?.trim() ||
    name
  );
}

function makeFamilyProduct(family, products) {
  const variants = products.map((product) => ({
    ...product,
    variantLabel: flavorLabel(product.name),
  }));
  const priced = variants.filter(
    (variant) =>
      variant.price !== null && Number.isFinite(Number(variant.price)),
  );
  const available = priced.filter(
    (variant) => variant.availableForOrder !== false,
  );
  const first = variants[0];

  return {
    ...first,
    id: `drink-family-${family.key.replace(/[^a-z0-9]+/g, "-")}`,
    name: family.label,
    variantSelectorLabel: family.selectorLabel || "Elige el sabor",
    description: `Elige entre ${variants.length} opciones al abrir este producto.`,
    price: available.length
      ? Math.min(...available.map((variant) => Number(variant.price)))
      : priced.length
        ? Math.min(...priced.map((variant) => Number(variant.price)))
        : null,
    priceLabel: priced.length ? "" : first.priceLabel,
    availableForOrder: available.length > 0,
    availabilityLabel:
      available.length > 0
        ? ""
        : variants.find((variant) => variant.availabilityLabel)?.availabilityLabel || "",
    badge: null,
    tags: [`${variants.length} opciones`],
    featured: variants.some((variant) => variant.featured),
    variants,
  };
}

/** Agrupa familias seleccionadas; los productos originales siguen siendo variantes del carrito. */
export function groupDrinkVariants(products = []) {
  const families = new Map();

  for (const product of products) {
    const family = familyFor(product);
    if (!family) continue;
    if (!families.has(family.key))
      families.set(family.key, { ...family, products: [] });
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

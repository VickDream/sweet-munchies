import { GOOGLE_SHEET_ID, SHEET_TABS } from "../config/business.js";
import {
  categories as presentationCategories,
  modifiers as presentationModifiers,
  products as legacyCatalog,
} from "../config/store.config.js";
import { parseCsv } from "../utils/csvParser.js";

export interface SheetProduct {
  id: string;
  categoryId: string;
  category: string;
  subcategory: string;
  name: string;
  description: string;
  price: number | null;
  priceLabel: string;
  availableForOrder: boolean;
  availabilityLabel?: string;
  image: string;
  svgImage?: string;
  badge?: string | null;
  tags: string[];
  featured: boolean;
  prepTime?: string;
  allowsMilk: false;
  allowsToppings: boolean;
  maxToppings?: number;
  freeToppings?: number;
  requiredToppingIds?: string[];
  allowsSyrups: boolean;
  maxSyrups?: number;
  freeSyrups?: number;
  allowsExtras: boolean;
}

export interface SheetOption {
  id: string;
  label: string;
  priceDelta: number;
  emoji?: string;
  availableForOrder?: boolean;
  availabilityLabel?: string;
}

interface ModifierGroup {
  id: string;
  label: string;
  helper: string;
  freeCount?: number;
  required?: boolean;
  options: SheetOption[];
}

export interface MenuModifiers {
  milk: ModifierGroup;
  toppings: ModifierGroup;
  syrups: ModifierGroup;
  extras: ModifierGroup;
  notes: { label: string; helper: string; maxLength: number; maxLines: number };
}

export interface MenuData {
  categories: {
    id: string;
    name: string;
    icon: string;
    image: string;
    svgImage: string;
    blurb: string;
  }[];
  products: SheetProduct[];
  modifiers: MenuModifiers;
  updatedAt: number;
}

type SheetRow = Record<string, string>;

const sheetDefinitions = [
  { tab: SHEET_TABS.desserts, kind: "products" },
  { tab: SHEET_TABS.hotDrinks, kind: "products" },
  { tab: SHEET_TABS.coldDrinks, kind: "products" },
  { tab: SHEET_TABS.seasonal, kind: "products" },
  { tab: SHEET_TABS.toppingsAndSyrups, kind: "options" },
  { tab: SHEET_TABS.paidExtras, kind: "extras" },
] as const;

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-MX")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const toId = (value: string) => normalize(value).replace(/\s+/g, "-");

function isOutOfStock(status: string) {
  return ["agotado", "agotada", "sin stock", "no disponible"].includes(
    normalize(status),
  );
}

function findHeaderRow(rows: string[][]) {
  return rows.findIndex((row) => {
    const first = normalize(row[0] || "");
    const firstColumn = first.split(" ").at(-1);
    const second = normalize(row[1] || "");
    return (
      ["postre", "bebida", "especial", "tipo", "extra"].includes(
        firstColumn || "",
      ) &&
      (second.includes("precio") || second.includes("opcion"))
    );
  });
}

function readRows(csv: string): SheetRow[] {
  const rows = parseCsv(csv);
  const headerIndex = findHeaderRow(rows);
  if (headerIndex < 0)
    throw new Error(
      "No se encontraron encabezados válidos en una pestaña de Google Sheets.",
    );
  const headers = rows[headerIndex].map((value, index) => {
    const header = normalize(value);
    if (index === 0) {
      const candidate = header.split(" ").at(-1);
      if (
        ["postre", "bebida", "especial", "tipo", "extra"].includes(
          candidate || "",
        )
      )
        return candidate;
    }
    return header;
  });

  return rows
    .slice(headerIndex + 1)
    .map((values) => {
      const record: SheetRow = {};
      headers.forEach((header, index) => {
        if (header) record[header] = (values[index] || "").trim();
      });
      return record;
    })
    .filter((record) => Object.values(record).some(Boolean));
}

function readPrice(value: string): number | null {
  if (!value || normalize(value).includes("consultar")) return null;
  const parsed = Number(value.replace(/[^\d.,-]/g, "").replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function getProductColumns(row: SheetRow) {
  return {
    name: row.postre || row.bebida || row.especial || row.extra || "",
    priceText: row.precio || "",
    subcategory: row.subcategoria || "",
    description: row["detalles incluye"] || "",
  };
}

function legacyMetadata(name: string) {
  const normalized = normalize(name);
  const exact = legacyCatalog.find(
    (product) => normalize(product.name) === normalized,
  );
  if (exact) return exact;

  const aliases: [RegExp, string][] = [
    [/^banderillas? rellenas? de nutella$/, "banderilla-nutella"],
    [/^minihotcakes especiales/, "minihotcakes-especiales"],
    [/^donitas(?: \(|$)/, "donitas"],
  ];
  const id = aliases.find(([pattern]) => pattern.test(normalized))?.[1];
  return id ? legacyCatalog.find((product) => product.id === id) : undefined;
}

function categoryFor(tab: string, subcategory: string) {
  if (tab === SHEET_TABS.hotDrinks)
    return presentationCategories.find(
      (item) => item.id === "bebidas-calientes",
    )!;
  if (tab === SHEET_TABS.coldDrinks)
    return presentationCategories.find((item) => item.id === "bebidas-frias")!;
  if (
    tab === SHEET_TABS.seasonal ||
    ["light", "waffles"].includes(normalize(subcategory))
  ) {
    return presentationCategories.find(
      (item) => item.id === "especiales-temporada",
    )!;
  }
  if (
    ["fresas con crema", "fresas con chocolate", "marquesitas"].includes(
      normalize(subcategory),
    )
  ) {
    return presentationCategories.find(
      (item) => item.id === "fresas-marquesitas",
    )!;
  }
  return presentationCategories.find((item) => item.id === "postres-dulces")!;
}

function countIncluded(text: string, item: "topping" | "jarabe") {
  const count = text.match(new RegExp(`(\\d+)\\s+${item}s?`, "i"));
  if (count) return Number(count[1]);
  return new RegExp(`\\b${item}s?\\b`, "i").test(text) ? 1 : 0;
}

function makeProduct(tab: string, row: SheetRow): SheetProduct | null {
  const { name, priceText, subcategory, description } = getProductColumns(row);
  if (!name) return null;

  const category = categoryFor(tab, subcategory);
  const metadata = legacyMetadata(name);
  const portionRules: Record<
    string,
    {
      maxToppings: number;
      freeToppings: number;
      maxSyrups: number;
      freeSyrups: number;
      requiredToppingIds?: string[];
    }
  > = {
    "fresas con crema vaso chico": {
      maxToppings: 1,
      freeToppings: 1,
      maxSyrups: 1,
      freeSyrups: 1,
    },
    "fresas con crema vaso grande": {
      maxToppings: 2,
      freeToppings: 2,
      maxSyrups: 1,
      freeSyrups: 1,
    },
    "fresas con crema domo": {
      maxToppings: 2,
      freeToppings: 2,
      maxSyrups: 1,
      freeSyrups: 1,
      requiredToppingIds: ["topping-premium"],
    },
  };
  const portionRule = portionRules[normalize(name)];
  const toppings =
    portionRule?.maxToppings ?? countIncluded(description, "topping");
  const syrups = portionRule?.maxSyrups ?? countIncluded(description, "jarabe");
  const price = readPrice(priceText);
  const isMarkedOutOfStock = isOutOfStock(row.estado || "");
  const isSoda = normalize(subcategory) === "sodas italianas";
  const sizeName = name.match(/\(([^)]+)\)/)?.[1];

  return {
    id:
      metadata?.id && normalize(name).startsWith("donitas")
        ? `donitas-${toId(sizeName || "5 piezas")}`
        : metadata?.id || `${toId(tab)}-${toId(name)}`,
    categoryId: category.id,
    category: tab,
    subcategory,
    name,
    description,
    price,
    priceLabel: price === null ? priceText || "Consultar en tienda" : "",
    availableForOrder: price !== null && !isMarkedOutOfStock,
    availabilityLabel: isMarkedOutOfStock ? "Agotado" : "",
    image: metadata?.image || category.image,
    svgImage: metadata?.svgImage || category.svgImage,
    badge: metadata?.badge || null,
    tags: metadata?.tags || [],
    featured: Boolean(metadata?.featured),
    prepTime: metadata?.prepTime,
    allowsMilk: false,
    allowsToppings: toppings > 0,
    ...(toppings > 0
      ? {
          maxToppings: toppings,
          freeToppings: portionRule?.freeToppings ?? toppings,
        }
      : {}),
    ...(portionRule?.requiredToppingIds
      ? { requiredToppingIds: portionRule.requiredToppingIds }
      : {}),
    allowsSyrups: syrups > 0,
    ...(syrups > 0
      ? { maxSyrups: syrups, freeSyrups: portionRule?.freeSyrups ?? syrups }
      : {}),
    allowsExtras: isSoda,
  };
}

function makeModifiers(
  optionRows: SheetRow[],
  extraRows: SheetRow[],
): MenuModifiers {
  const oldToppings = new Map(
    presentationModifiers.toppings.options.map((option) => [
      normalize(option.label),
      option,
    ]),
  );
  const oldSyrups = new Map(
    presentationModifiers.syrups.options.map((option) => [
      normalize(option.label),
      option,
    ]),
  );
  const toppings = optionRows
    .filter((row) => normalize(row.tipo) === "toppings")
    .map((row) => {
      const label = row["opcion sabor"];
      const old = oldToppings.get(normalize(label));
      const unavailable = isOutOfStock(row.estado || "");
      return {
        id: toId(label),
        label,
        priceDelta: 0,
        availableForOrder: !unavailable,
        availabilityLabel: unavailable ? "Agotado" : "",
        ...(old?.emoji ? { emoji: old.emoji } : {}),
      };
    });
  const premiumTopping = presentationModifiers.toppings.options.find(
    (option) => option.id === "topping-premium",
  );
  if (
    premiumTopping &&
    !toppings.some((option) => option.id === premiumTopping.id)
  ) {
    toppings.push({ ...premiumTopping, availableForOrder: true, availabilityLabel: "" });
  }
  const syrups = optionRows
    .filter((row) => normalize(row.tipo) === "jarabes")
    .map((row) => {
      const label = row["opcion sabor"];
      const old = oldSyrups.get(normalize(label));
      const unavailable = isOutOfStock(row.estado || "");
      return {
        id: toId(label),
        label,
        priceDelta: 0,
        availableForOrder: !unavailable,
        availabilityLabel: unavailable ? "Agotado" : "",
        ...(old?.emoji ? { emoji: old.emoji } : {}),
      };
    });
  const extras = extraRows
    .map((row) => {
      const { name, priceText } = getProductColumns(row);
      const unavailable = isOutOfStock(row.estado || "");
      return {
        id: toId(name),
        label: name,
        priceDelta: readPrice(priceText) ?? 0,
        availableForOrder: !unavailable,
        availabilityLabel: unavailable ? "Agotado" : "",
      };
    })
    .filter((option) => option.label);

  return {
    milk: { ...presentationModifiers.milk, options: [] },
    toppings: { ...presentationModifiers.toppings, options: toppings },
    syrups: { ...presentationModifiers.syrups, options: syrups },
    extras: { ...presentationModifiers.extras, options: extras },
    notes: presentationModifiers.notes,
  };
}

async function fetchSheet(
  tab: string,
  signal?: AbortSignal,
): Promise<SheetRow[]> {
  const cacheBust = Date.now();
  const url = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}&cacheBust=${cacheBust}`;
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok)
    throw new Error(
      `No se pudo leer la pestaña "${tab}" (${response.status}).`,
    );
  return readRows(await response.text());
}

export async function fetchMenu(signal?: AbortSignal): Promise<MenuData> {
  const sheets = await Promise.all(
    sheetDefinitions.map(async ({ tab, kind }) => ({
      tab,
      kind,
      rows: await fetchSheet(tab, signal),
    })),
  );
  const products: SheetProduct[] = [];
  let optionRows: SheetRow[] = [];
  let extraRows: SheetRow[] = [];

  for (const sheet of sheets) {
    if (sheet.kind === "options") optionRows = sheet.rows;
    else if (sheet.kind === "extras") extraRows = sheet.rows;
    else
      products.push(
        ...sheet.rows
          .map((row) => makeProduct(sheet.tab, row))
          .filter((product): product is SheetProduct => Boolean(product)),
      );
  }
  if (!products.length)
    throw new Error("La hoja no contiene productos disponibles.");

  const modifiers = makeModifiers(optionRows, extraRows);
  const unavailableRequiredToppings = new Set(
    modifiers.toppings.options
      .filter((option) => option.availableForOrder === false)
      .map((option) => option.id),
  );
  const menuProducts = products.map((product) => {
    const requiredToppingUnavailable = product.requiredToppingIds?.some((id) =>
      unavailableRequiredToppings.has(id),
    );
    if (product.availableForOrder === false || !requiredToppingUnavailable) {
      return product;
    }
    return {
      ...product,
      availableForOrder: false,
      availabilityLabel: "Agotado",
    };
  });

  return {
    categories: presentationCategories,
    products: menuProducts,
    modifiers,
    updatedAt: Date.now(),
  };
}

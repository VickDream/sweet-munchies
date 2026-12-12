import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import {
  store,
  fulfillment,
  payments,
  modifiers as defaultModifiers,
  products as defaultCatalog,
  formatCurrency,
} from "../config/store.config.js";
import { createId, roundMoney } from "../utils/format.js";
import {
  buildOrderLink,
  describeDestination,
} from "../utils/whatsappBuilder.js";

const STORAGE_VERSION = 1;
const modeById = new Map(fulfillment.modes.map((mode) => [mode.id, mode]));
const paymentById = new Map(
  payments.methods.map((method) => [method.id, method]),
);

function optionMap(group) {
  return new Map(group.options.map((option) => [option.id, option]));
}

function createRuntime(products, modifiers) {
  return {
    productById: new Map(products.map((product) => [product.id, product])),
    toppingOptions: optionMap(modifiers.toppings),
    syrupOptions: optionMap(modifiers.syrups),
    extraOptions: optionMap(modifiers.extras),
    milkOptions: optionMap(modifiers.milk),
    modifiers,
  };
}

const defaultRuntime = createRuntime(defaultCatalog, defaultModifiers);

function priceOfOption(options, id) {
  const option = options.get(id);
  return option?.availableForOrder === false ? 0 : option?.priceDelta ?? 0;
}

export function createInitialDraft() {
  return {
    mode: fulfillment.defaultMode,
    table: "",
    pickupSlot: fulfillment.pickupSlots[0] || "",
    name: "",
    phone: "",
    address: "",
    neighborhood: "",
    payment: payments.defaultMethod,
    orderNotes: "",
  };
}

const initialState = { items: [], draft: createInitialDraft() };

export function computeUnitPrice(item, runtime = defaultRuntime) {
  const {
    productById,
    toppingOptions,
    syrupOptions,
    extraOptions,
    milkOptions,
    modifiers,
  } = runtime;
  const product = productById.get(item.productId);
  if (!product) return 0;

  const size = product.sizes?.find((option) => option.id === item.sizeId);
  const sizeDelta = size?.priceDelta ?? 0;
  const milkDelta = item.milkId ? priceOfOption(milkOptions, item.milkId) : 0;
  const extrasDelta = (item.extraIds || []).reduce(
    (sum, id) => sum + priceOfOption(extraOptions, id),
    0,
  );
  const freeToppings =
    product.freeToppings ?? modifiers.toppings.freeCount ?? 0;
  const freeSyrups = product.freeSyrups ?? modifiers.syrups.freeCount ?? 0;
  const toppingsDelta = (item.toppingIds || []).reduce(
    (sum, id, index) =>
      index < freeToppings ? sum : sum + priceOfOption(toppingOptions, id),
    0,
  );
  const syrupsDelta = (item.syrupIds || []).reduce(
    (sum, id, index) =>
      index < freeSyrups ? sum : sum + priceOfOption(syrupOptions, id),
    0,
  );

  return roundMoney(
    (Number(product.price) || 0) +
      sizeDelta +
      milkDelta +
      extrasDelta +
      toppingsDelta +
      syrupsDelta,
  );
}

export function describeItem(item, runtime = defaultRuntime) {
  const {
    productById,
    toppingOptions,
    syrupOptions,
    extraOptions,
    milkOptions,
  } = runtime;
  const product = productById.get(item.productId) || {};
  const size = product.sizes?.find((option) => option.id === item.sizeId);
  const milk = item.milkId ? milkOptions.get(item.milkId) : null;
  const toppingLabels = (item.toppingIds || [])
    .map((id) => toppingOptions.get(id)?.label)
    .filter(Boolean);
  const syrupLabels = (item.syrupIds || [])
    .map((id) => syrupOptions.get(id)?.label)
    .filter(Boolean);
  const extraLabels = (item.extraIds || [])
    .map((id) => extraOptions.get(id)?.label)
    .filter(Boolean);

  return {
    sizeLabel: size?.label || "",
    milkLabel: milk?.label || "",
    toppingLabels,
    syrupLabels,
    extraLabels,
  };
}

function signatureOf(item) {
  return JSON.stringify({
    productId: item.productId,
    sizeId: item.sizeId,
    milkId: item.milkId,
    toppingIds: item.toppingIds || [],
    syrupIds: item.syrupIds || [],
    extraIds: item.extraIds || [],
    notes: item.notes || "",
  });
}

function toLine(input, runtime) {
  const { productById, modifiers } = runtime;
  const product = productById.get(input.productId);
  const base = {
    id: createId("line"),
    productId: input.productId,
    name: product?.name || "Producto",
    image: product?.image || "",
    categoryId: product?.categoryId || "",
    sizeId: input.sizeId || "",
    milkId: input.milkId || "",
    toppingIds: [...(input.toppingIds || [])],
    syrupIds: [...(input.syrupIds || [])],
    extraIds: [...(input.extraIds || [])],
    notes: (input.notes || "").trim().slice(0, modifiers.notes.maxLength),
    quantity: Math.max(1, Number(input.quantity) || 1),
  };
  const unitPrice = computeUnitPrice(base, runtime);
  return {
    ...base,
    ...describeItem(base, runtime),
    unitPrice,
    lineTotal: roundMoney(unitPrice * base.quantity),
  };
}

function withSignature(line) {
  return { ...line, signature: signatureOf(line) };
}

export function cartReducer(state, action, runtime = defaultRuntime) {
  const {
    productById,
    toppingOptions,
    syrupOptions,
    extraOptions,
    milkOptions,
  } = runtime;

  switch (action.type) {
    case "add": {
      const line = withSignature(toLine(action.payload, runtime));
      const existing = state.items.find(
        (item) => item.signature === line.signature,
      );
      if (existing) {
        return {
          ...state,
          items: state.items.map((item) =>
            item.signature === line.signature
              ? {
                  ...item,
                  quantity: item.quantity + line.quantity,
                  lineTotal: roundMoney(
                    item.unitPrice * (item.quantity + line.quantity),
                  ),
                }
              : item,
          ),
        };
      }
      return { ...state, items: [...state.items, line] };
    }

    case "increment":
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                lineTotal: roundMoney(item.unitPrice * (item.quantity + 1)),
              }
            : item,
        ),
      };

    case "decrement":
      return {
        ...state,
        items: state.items
          .map((item) =>
            item.id === action.id
              ? {
                  ...item,
                  quantity: item.quantity - 1,
                  lineTotal: roundMoney(item.unitPrice * (item.quantity - 1)),
                }
              : item,
          )
          .filter((item) => item.quantity > 0),
      };

    case "remove":
      return {
        ...state,
        items: state.items.filter((item) => item.id !== action.id),
      };
    case "clear":
      return { ...state, items: [] };
    case "draft":
      return { ...state, draft: { ...state.draft, ...action.patch } };
    case "resetDraft":
      return { ...state, draft: createInitialDraft() };

    case "hydrate": {
      const saved = action.payload || {};
      const draft = { ...createInitialDraft(), ...(saved.draft || {}) };
      const items = (Array.isArray(saved.items) ? saved.items : [])
        .filter(
          (item) =>
            productById.has(item.productId) &&
            productById.get(item.productId)?.availableForOrder !== false,
        )
        .map((item) => {
          const product = productById.get(item.productId);
          const sizeValid =
            product.sizes?.some((size) => size.id === item.sizeId) ?? false;
          const safe = {
            productId: item.productId,
            sizeId: sizeValid ? item.sizeId : product.sizes?.[0]?.id || "",
            milkId: milkOptions.has(item.milkId) ? item.milkId : "",
            toppingIds: (item.toppingIds || []).filter(
              (id) =>
                toppingOptions.has(id) &&
                toppingOptions.get(id)?.availableForOrder !== false,
            ),
            syrupIds: (item.syrupIds || []).filter(
              (id) =>
                syrupOptions.has(id) &&
                syrupOptions.get(id)?.availableForOrder !== false,
            ),
            extraIds: (item.extraIds || []).filter(
              (id) =>
                extraOptions.has(id) &&
                extraOptions.get(id)?.availableForOrder !== false,
            ),
            notes: item.notes || "",
            quantity: item.quantity,
          };
          const { id: savedId, ...rest } = withSignature(toLine(safe, runtime));
          return {
            ...rest,
            id: item.id || savedId || createId("line"),
            signature: signatureOf(rest),
          };
        });
      return { items, draft };
    }

    default:
      return state;
  }
}

function readStorage() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(store.storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.version === STORAGE_VERSION ? parsed : null;
  } catch {
    return null;
  }
}

function writeStorage(state) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      store.storageKey,
      JSON.stringify({
        version: STORAGE_VERSION,
        items: state.items,
        draft: state.draft,
      }),
    );
  } catch {
    // Storage can be unavailable or full; in-memory cart operation continues.
  }
}

export function useCart({
  products = defaultCatalog,
  modifiers = defaultModifiers,
} = {}) {
  const [lastAdded, setLastAdded] = useState(null);
  const runtime = useMemo(
    () => createRuntime(products, modifiers),
    [products, modifiers],
  );
  const reducer = useCallback(
    (state, action) => cartReducer(state, action, runtime),
    [runtime],
  );
  const [state, dispatch] = useReducer(reducer, initialState, (base) => {
    const saved = readStorage();
    return saved
      ? cartReducer(base, { type: "hydrate", payload: saved }, runtime)
      : base;
  });

  const unavailableItemCount = useMemo(
    () =>
      state.items.filter((item) => {
        const product = runtime.productById.get(item.productId);
        const hasUnavailableOption = (ids, options) =>
          (ids || []).some(
            (id) =>
              !options.has(id) || options.get(id)?.availableForOrder === false,
          );
        return (
          !product ||
          product.availableForOrder === false ||
          hasUnavailableOption(item.toppingIds, runtime.toppingOptions) ||
          hasUnavailableOption(item.syrupIds, runtime.syrupOptions) ||
          hasUnavailableOption(item.extraIds, runtime.extraOptions)
        );
      }).length,
    [state.items, runtime],
  );

  useEffect(() => writeStorage(state), [state]);

  useEffect(() => {
    dispatch({
      type: "hydrate",
      payload: { items: state.items, draft: state.draft },
    });
  }, [runtime]);

  const mode = modeById.get(state.draft.mode) || fulfillment.modes[0];
  const totals = useMemo(() => {
    const subtotal = roundMoney(
      state.items.reduce((sum, item) => sum + item.lineTotal, 0),
    );
    const itemCount = state.items.reduce((sum, item) => sum + item.quantity, 0);
    let deliveryFee = 0;
    if (mode && mode.fee > 0 && subtotal > 0) {
      deliveryFee = mode.freeOver && subtotal >= mode.freeOver ? 0 : mode.fee;
    }

    const savings = roundMoney(
      state.items.reduce((sum, item) => {
        const product = runtime.productById.get(item.productId) || {};
        const freeToppings =
          product.freeToppings ?? runtime.modifiers.toppings.freeCount ?? 0;
        const freeSyrups =
          product.freeSyrups ?? runtime.modifiers.syrups.freeCount ?? 0;
        const toppingSaved = (item.toppingIds || [])
          .slice(0, freeToppings)
          .reduce(
            (amount, id) => amount + priceOfOption(runtime.toppingOptions, id),
            0,
          );
        const syrupSaved = (item.syrupIds || [])
          .slice(0, freeSyrups)
          .reduce(
            (amount, id) => amount + priceOfOption(runtime.syrupOptions, id),
            0,
          );
        return sum + (toppingSaved + syrupSaved) * item.quantity;
      }, 0),
    );

    return {
      subtotal,
      itemCount,
      deliveryFee,
      savings,
      total: roundMoney(subtotal + deliveryFee),
      freeDeliveryGap:
        mode?.freeOver && subtotal > 0
          ? Math.max(0, roundMoney(mode.freeOver - subtotal))
          : 0,
    };
  }, [state.items, mode, runtime]);

  const quantityOf = useCallback(
    (productId) =>
      state.items
        .filter((item) => item.productId === productId)
        .reduce((sum, item) => sum + item.quantity, 0),
    [state.items],
  );
  const addItem = useCallback(
    (payload) => {
      dispatch({ type: "add", payload });
      const product = runtime.productById.get(payload.productId);
      if (product) setLastAdded({ name: product.name, at: Date.now() });
    },
    [runtime],
  );
  const updateQuantity = useCallback((id, delta) => {
    dispatch({ type: delta > 0 ? "increment" : "decrement", id });
  }, []);
  const removeItem = useCallback((id) => dispatch({ type: "remove", id }), []);
  const clearCart = useCallback(() => dispatch({ type: "clear" }), []);
  const updateDraft = useCallback(
    (patch) => dispatch({ type: "draft", patch }),
    [],
  );
  const setMode = useCallback((modeId) => {
    const next = modeById.get(modeId);
    if (!next) return;
    const patch = { mode: modeId };
    if (!next.requiresTable) patch.table = "";
    dispatch({ type: "draft", patch });
  }, []);
  const resetDraft = useCallback(() => dispatch({ type: "resetDraft" }), []);

  const draftErrors = useMemo(() => {
    const errors = {};
    if (!mode) return errors;
    if (mode.requiresTable && !state.draft.table)
      errors.table = "Elige tu mesa";
    if (mode.requiresName && !state.draft.name.trim())
      errors.name = "Escribe tu nombre";
    if (mode.requiresAddress && !state.draft.address.trim())
      errors.address = "Escribe tu dirección";
    return errors;
  }, [mode, state.draft]);
  const isDraftValid = Object.keys(draftErrors).length === 0;
  const paymentLabel = paymentById.get(state.draft.payment)?.label || "";

  const buildOrder = useCallback(() => {
    const order = {
      code: `SH-${Math.floor(1000 + Math.random() * 9000)}`,
      date: new Date(),
    };
    const { message, url } = buildOrderLink({
      items: state.items,
      totals,
      draft: { ...state.draft, paymentLabel },
      order,
    });
    return {
      ...order,
      message,
      url,
      items: state.items,
      totals,
      draft: state.draft,
      destination: describeDestination(state.draft),
    };
  }, [state.items, state.draft, totals, paymentLabel]);

  return {
    items: state.items,
    draft: state.draft,
    mode,
    totals,
    draftErrors,
    isDraftValid,
    paymentLabel,
    destination: describeDestination(state.draft),
    lastAdded,
    isEmpty: state.items.length === 0,
    unavailableItemCount,
    quantityOf,
    formatPrice: formatCurrency,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    setMode,
    updateDraft,
    resetDraft,
    buildOrder,
  };
}

export default useCart;

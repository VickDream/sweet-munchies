interface ConfigOption { id: string; label: string; priceDelta: number; emoji?: string }
interface ConfigModifier { id: string; label: string; helper: string; freeCount?: number; required?: boolean; options: ConfigOption[] }
interface ConfigProduct { id: string; categoryId: string; name: string; price: number; image: string; svgImage?: string; badge?: string | null; tags?: string[]; featured?: boolean; prepTime?: string; [key: string]: unknown }
export const categories: { id: string; name: string; icon: string; image: string; svgImage: string; blurb: string }[]
export const products: ConfigProduct[]
export const modifiers: { milk: ConfigModifier; toppings: ConfigModifier; syrups: ConfigModifier; extras: ConfigModifier; notes: { label: string; helper: string; maxLength: number; maxLines: number } }

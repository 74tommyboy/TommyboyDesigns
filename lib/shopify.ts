const domain = process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN!
const token = process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN!
const endpoint = `https://${domain}/api/2024-01/graphql.json`

async function shopifyFetch<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': token,
    },
    body: JSON.stringify({ query, variables }),
    next: { revalidate: 60 },
  })

  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Shopify API error: ${res.status} — ${body}`)
  }
  const { data, errors } = await res.json()
  if (errors) throw new Error(errors[0].message)
  return data
}

// ─── Types ───────────────────────────────────────────────
// The "Search engine listing" fields from Shopify admin; null when left blank.
export interface ShopifySeo {
  title: string | null
  description: string | null
}

export interface ShopifyProduct {
  id: string
  handle: string
  title: string
  vendor: string
  seo: ShopifySeo
  description: string
  descriptionHtml: string
  tags: string[]
  updatedAt: string
  priceRange: {
    minVariantPrice: { amount: string; currencyCode: string }
    maxVariantPrice: { amount: string; currencyCode: string }
  }
  compareAtPriceRange: {
    minVariantPrice: { amount: string; currencyCode: string }
  }
  images: { edges: Array<{ node: { url: string; altText: string | null } }> }
  variants: { edges: Array<{ node: ShopifyVariant }> }
  collections: { edges: Array<{ node: { handle: string; title: string } }> }
}

export interface ShopifyVariant {
  id: string
  title: string
  sku: string | null
  barcode: string | null
  availableForSale: boolean
  price: { amount: string; currencyCode: string }
  compareAtPrice: { amount: string; currencyCode: string } | null
  selectedOptions: Array<{ name: string; value: string }>
  image: { url: string; altText: string | null } | null
}

export interface ShopifyCollection {
  id: string
  handle: string
  title: string
  seo: ShopifySeo
  description: string
  updatedAt: string
  image: { url: string; altText: string | null } | null
  products: { edges: Array<{ node: ShopifyProduct }> }
}

export interface ShopifyCart {
  id: string
  checkoutUrl: string
  totalQuantity: number
  cost: { totalAmount: { amount: string; currencyCode: string } }
  lines: {
    edges: Array<{
      node: {
        id: string
        quantity: number
        attributes: Array<{ key: string; value: string }>
        merchandise: {
          id: string
          title: string
          product: { title: string; handle: string }
          image: { url: string; altText: string | null } | null
          price: { amount: string; currencyCode: string }
        }
      }
    }>
  }
}

// ─── Product Fragments ───────────────────────────────────
const PRODUCT_FRAGMENT = `
  id
  handle
  title
  vendor
  seo { title description }
  description
  descriptionHtml
  tags
  updatedAt
  priceRange {
    minVariantPrice { amount currencyCode }
    maxVariantPrice { amount currencyCode }
  }
  compareAtPriceRange {
    minVariantPrice { amount currencyCode }
  }
  images(first: 10) {
    edges { node { url altText } }
  }
  variants(first: 250) {
    edges {
      node {
        id title sku barcode availableForSale
        price { amount currencyCode }
        compareAtPrice { amount currencyCode }
        selectedOptions { name value }
        image { url altText }
      }
    }
  }
  collections(first: 3) {
    edges { node { handle title } }
  }
`

// ─── Queries ─────────────────────────────────────────────
export async function getProducts(first = 20): Promise<ShopifyProduct[]> {
  const data = await shopifyFetch<{ products: { edges: Array<{ node: ShopifyProduct }> } }>(`
    query GetProducts($first: Int!) {
      products(first: $first, sortKey: BEST_SELLING) {
        edges { node { ${PRODUCT_FRAGMENT} } }
      }
    }
  `, { first })
  return data.products.edges.map(e => e.node)
}

// Tag a product with this in Shopify to feature it on /new and in the announcement bar.
export const NEW_ARRIVALS_TAG = 'new'

// Products carrying a Shopify tag, newest first. Powers /new and the announcement bar.
export async function getProductsByTag(tag: string, first = 50): Promise<ShopifyProduct[]> {
  const data = await shopifyFetch<{ products: { edges: Array<{ node: ShopifyProduct }> } }>(`
    query GetProductsByTag($first: Int!, $query: String!) {
      products(first: $first, query: $query, sortKey: CREATED_AT, reverse: true) {
        edges { node { ${PRODUCT_FRAGMENT} } }
      }
    }
  `, { first, query: `tag:${tag}` })
  return data.products.edges.map(e => e.node)
}

export async function getProduct(handle: string): Promise<ShopifyProduct | null> {
  const data = await shopifyFetch<{ product: ShopifyProduct | null }>(`
    query GetProduct($handle: String!) {
      product(handle: $handle) { ${PRODUCT_FRAGMENT} }
    }
  `, { handle })
  return data.product
}

export async function getProductById(numericId: string): Promise<ShopifyProduct | null> {
  const id = `gid://shopify/Product/${numericId}`
  const data = await shopifyFetch<{ node: ShopifyProduct | null }>(`
    query GetProductById($id: ID!) {
      node(id: $id) {
        ... on Product { ${PRODUCT_FRAGMENT} }
      }
    }
  `, { id })
  return data.node
}

export async function getCollections(): Promise<ShopifyCollection[]> {
  const data = await shopifyFetch<{ collections: { edges: Array<{ node: ShopifyCollection }> } }>(`
    query GetCollections {
      collections(first: 20) {
        edges {
          node {
            id handle title seo { title description } description updatedAt
            image { url altText }
            products(first: 4) {
              edges { node { ${PRODUCT_FRAGMENT} } }
            }
          }
        }
      }
    }
  `)
  return data.collections.edges.map(e => e.node)
}

export async function getCollection(handle: string): Promise<ShopifyCollection | null> {
  const data = await shopifyFetch<{ collection: ShopifyCollection | null }>(`
    query GetCollection($handle: String!) {
      collection(handle: $handle) {
        id handle title seo { title description } description updatedAt
        image { url altText }
        products(first: 50) {
          edges { node { ${PRODUCT_FRAGMENT} } }
        }
      }
    }
  `, { handle })
  return data.collection
}

// ─── Cart ─────────────────────────────────────────────────
// Returns null once a cart has been checked out or has expired.
export async function getCart(cartId: string): Promise<ShopifyCart | null> {
  const data = await shopifyFetch<{ cart: ShopifyCart | null }>(`
    query GetCart($cartId: ID!) {
      cart(id: $cartId) {
        id checkoutUrl totalQuantity
        cost { totalAmount { amount currencyCode } }
        lines(first: 20) {
          edges {
            node {
              id quantity
              attributes { key value }
              merchandise {
                ... on ProductVariant {
                  id title
                  product { title handle }
                  image { url altText }
                  price { amount currencyCode }
                }
              }
            }
          }
        }
      }
    }
  `, { cartId })
  return data.cart
}

// ─── Cart Mutations ───────────────────────────────────────
export async function createCart(): Promise<ShopifyCart> {
  const data = await shopifyFetch<{ cartCreate: { cart: ShopifyCart } }>(`
    mutation CartCreate {
      cartCreate {
        cart {
          id checkoutUrl totalQuantity
          cost { totalAmount { amount currencyCode } }
          lines(first: 20) {
            edges {
              node {
                id quantity
                attributes { key value }
                merchandise {
                  ... on ProductVariant {
                    id title
                    product { title handle }
                    image { url altText }
                    price { amount currencyCode }
                  }
                }
              }
            }
          }
        }
      }
    }
  `)
  return data.cartCreate.cart
}

export async function addToCart(cartId: string, variantId: string, quantity: number, attributes: Array<{ key: string; value: string }> = []): Promise<ShopifyCart> {
  const data = await shopifyFetch<{ cartLinesAdd: { cart: ShopifyCart } }>(`
    mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
      cartLinesAdd(cartId: $cartId, lines: $lines) {
        cart {
          id checkoutUrl totalQuantity
          cost { totalAmount { amount currencyCode } }
          lines(first: 20) {
            edges {
              node {
                id quantity
                attributes { key value }
                merchandise {
                  ... on ProductVariant {
                    id title
                    product { title handle }
                    image { url altText }
                    price { amount currencyCode }
                  }
                }
              }
            }
          }
        }
      }
    }
  `, {
    cartId,
    lines: [{ merchandiseId: variantId, quantity, attributes }],
  })
  return data.cartLinesAdd.cart
}

export async function addMultipleToCart(
  cartId: string,
  lines: Array<{ variantId: string; quantity: number; attributes?: Array<{ key: string; value: string }> }>
): Promise<ShopifyCart> {
  const data = await shopifyFetch<{ cartLinesAdd: { cart: ShopifyCart } }>(`
    mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
      cartLinesAdd(cartId: $cartId, lines: $lines) {
        cart {
          id checkoutUrl totalQuantity
          cost { totalAmount { amount currencyCode } }
          lines(first: 20) {
            edges {
              node {
                id quantity
                attributes { key value }
                merchandise {
                  ... on ProductVariant {
                    id title
                    product { title handle }
                    image { url altText }
                    price { amount currencyCode }
                  }
                }
              }
            }
          }
        }
      }
    }
  `, {
    cartId,
    lines: lines.map(l => ({ merchandiseId: l.variantId, quantity: l.quantity, attributes: l.attributes ?? [] })),
  })
  return data.cartLinesAdd.cart
}

export async function removeFromCart(cartId: string, lineId: string): Promise<ShopifyCart> {
  const data = await shopifyFetch<{ cartLinesRemove: { cart: ShopifyCart } }>(`
    mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
      cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
        cart {
          id checkoutUrl totalQuantity
          cost { totalAmount { amount currencyCode } }
          lines(first: 20) {
            edges {
              node {
                id quantity
                attributes { key value }
                merchandise {
                  ... on ProductVariant {
                    id title
                    product { title handle }
                    image { url altText }
                    price { amount currencyCode }
                  }
                }
              }
            }
          }
        }
      }
    }
  `, { cartId, lineIds: [lineId] })
  return data.cartLinesRemove.cart
}

export async function updateCartLine(cartId: string, lineId: string, quantity: number): Promise<ShopifyCart> {
  const data = await shopifyFetch<{ cartLinesUpdate: { cart: ShopifyCart } }>(`
    mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
      cartLinesUpdate(cartId: $cartId, lines: $lines) {
        cart {
          id checkoutUrl totalQuantity
          cost { totalAmount { amount currencyCode } }
          lines(first: 20) {
            edges {
              node {
                id quantity
                attributes { key value }
                merchandise {
                  ... on ProductVariant {
                    id title
                    product { title handle }
                    image { url altText }
                    price { amount currencyCode }
                  }
                }
              }
            }
          }
        }
      }
    }
  `, { cartId, lines: [{ id: lineId, quantity }] })
  return data.cartLinesUpdate.cart
}

// ─── Helpers ──────────────────────────────────────────────
// Collapse whitespace and trim to a meta-description length, cutting on a word boundary.
export function metaDescription(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length).replace(/[\s,;:.&\-–—]+$/, '')}…`
}

// Some handles contain non-ASCII characters (e.g. "™"); always percent-encode them in URLs.
export function productPath(handle: string): string {
  return `/products/${encodeURIComponent(handle)}`
}

export function formatMoney(amount: string, currencyCode = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode,
  }).format(parseFloat(amount))
}

// Third-party (Collective) products where the buyer can supply a logo/image.
// Only these exact products (matched by title, case/whitespace-insensitive), or any product tagged `custom-logo`.
const LOGO_UPLOAD_TITLES = [
  'CUSTOM LASER ENGRAVED METAL FLASKS – PERSONALIZED GIFT FOR ANY OCCASION',
  'CUSTOM ENGRAVED SLATE COASTERS – PERSONALIZED GIFT | PREMIUM NATURAL STONE',
].map((t) => t.replace(/\s+/g, ' ').trim().toLowerCase())

export function allowsLogoUpload(product: ShopifyProduct): boolean {
  const title = product.title.replace(/\s+/g, ' ').trim().toLowerCase()
  return product.tags.includes('custom-logo') || LOGO_UPLOAD_TITLES.includes(title)
}

export function isCustomProduct(product: ShopifyProduct): boolean {
  return product.tags.includes('custom') || product.title.toLowerCase().includes('custom')
}

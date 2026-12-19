'use client'

import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react'
import { ShopifyCart, createCart, addToCart, addMultipleToCart, removeFromCart, updateCartLine, getCart } from '@/lib/shopify'

interface CartContextType {
  cart: ShopifyCart | null
  cartOpen: boolean
  loading: boolean
  vacationMode: boolean
  vacationMessage: string | null
  openCart: () => void
  closeCart: () => void
  addItem: (variantId: string, quantity: number, attributes?: Array<{ key: string; value: string }>) => Promise<void>
  addItems: (items: Array<{ variantId: string; quantity: number; attributes?: Array<{ key: string; value: string }> }>) => Promise<void>
  removeItem: (lineId: string) => Promise<void>
  updateItem: (lineId: string, quantity: number) => Promise<void>
}

const CART_ID_KEY = 'tbd-cart-id'

// Storage can be blocked (private browsing); the cart then lasts for the page session only.
function readCartId(): string | null {
  try {
    return localStorage.getItem(CART_ID_KEY)
  } catch {
    return null
  }
}

function writeCartId(id: string | null) {
  try {
    if (id) localStorage.setItem(CART_ID_KEY, id)
    else localStorage.removeItem(CART_ID_KEY)
  } catch {}
}

const CartContext = createContext<CartContextType | null>(null)

export function CartProvider({
  children,
  vacationMode = false,
  vacationMessage = null,
}: {
  children: ReactNode
  vacationMode?: boolean
  vacationMessage?: string | null
}) {
  const [cart, setCart] = useState<ShopifyCart | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const cartRef = useRef<ShopifyCart | null>(null)

  const saveCart = useCallback((next: ShopifyCart | null) => {
    cartRef.current = next
    setCart(next)
    writeCartId(next?.id ?? null)
  }, [])

  // Throws on a network error, leaving the stored ID in place for a later attempt.
  const restoreCart = useCallback(async () => {
    const id = readCartId()
    if (!id) return
    const stored = await getCart(id)
    // An add may have finished while we were waiting; don't overwrite it with older data.
    if (!cartRef.current) saveCart(stored)
  }, [saveCart])

  useEffect(() => {
    restoreCart().catch(() => {})

    // Back button from checkout can revive a stale page, so re-read the cart.
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return
      cartRef.current = null
      setCart(null)
      restoreCart().catch(() => {})
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [restoreCart])

  const getOrCreateCart = useCallback(async (): Promise<string> => {
    if (!cartRef.current) await restoreCart()
    if (cartRef.current) return cartRef.current.id
    const newCart = await createCart()
    saveCart(newCart)
    return newCart.id
  }, [restoreCart, saveCart])

  const addItem = useCallback(async (
    variantId: string,
    quantity: number,
    attributes: Array<{ key: string; value: string }> = []
  ) => {
    setLoading(true)
    try {
      const cartId = await getOrCreateCart()
      const updated = await addToCart(cartId, variantId, quantity, attributes)
      if (!updated) throw new Error('Could not add to your cart. Please try again.')
      saveCart(updated)
      setCartOpen(true)
    } finally {
      setLoading(false)
    }
  }, [getOrCreateCart, saveCart])

  const addItems = useCallback(async (
    items: Array<{ variantId: string; quantity: number; attributes?: Array<{ key: string; value: string }> }>
  ) => {
    setLoading(true)
    try {
      const cartId = await getOrCreateCart()
      const updated = await addMultipleToCart(cartId, items)
      if (!updated) throw new Error('Could not add to your cart. Please try again.')
      saveCart(updated)
      setCartOpen(true)
    } finally {
      setLoading(false)
    }
  }, [getOrCreateCart, saveCart])

  const removeItem = useCallback(async (lineId: string) => {
    if (!cart) return
    setLoading(true)
    try {
      const updated = await removeFromCart(cart.id, lineId)
      saveCart(updated)
    } finally {
      setLoading(false)
    }
  }, [cart, saveCart])

  const updateItem = useCallback(async (lineId: string, quantity: number) => {
    if (!cart) return
    setLoading(true)
    try {
      const updated = await updateCartLine(cart.id, lineId, quantity)
      saveCart(updated)
    } finally {
      setLoading(false)
    }
  }, [cart, saveCart])

  return (
    <CartContext.Provider value={{
      cart,
      cartOpen,
      loading,
      vacationMode,
      vacationMessage,
      openCart: () => setCartOpen(true),
      closeCart: () => setCartOpen(false),
      addItem,
      addItems,
      removeItem,
      updateItem,
    }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}

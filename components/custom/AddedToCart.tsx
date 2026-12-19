'use client'

import Link from 'next/link'
import { CheckCircle } from 'lucide-react'
import { useCart } from '@/components/layout/CartProvider'

interface AddedToCartProps {
  item: 'tag' | 'coaster'
  onBuildAnother: () => void
}

export default function AddedToCart({ item, onBuildAnother }: AddedToCartProps) {
  const { openCart, vacationMode } = useCart()

  return (
    <div className="pt-28 pb-24 min-h-dvh flex items-center">
      <div className="max-w-lg mx-auto px-4 sm:px-6 text-center">
        <CheckCircle className="w-16 h-16 text-amber-bourbon mx-auto mb-6" />
        <h1 className="font-display text-white text-3xl tracking-wider mb-4">
          YOUR CUSTOM {item.toUpperCase()} IS IN YOUR CART
        </h1>
        <p className="text-steel-light leading-relaxed mb-8">
          We&apos;ve received your design.{' '}
          {vacationMode
            ? 'Checkout is paused while the shop is closed.'
            : 'Check out to complete your order, or keep shopping and pay for everything together.'}
        </p>

        <div className="flex flex-col gap-3">
          <button type="button" onClick={openCart} className="btn-primary justify-center">
            {vacationMode ? 'View Cart' : 'View Cart & Checkout'}
          </button>
          <Link href="/shop" className="btn-outline justify-center">
            Continue Shopping
          </Link>
          <button
            type="button"
            onClick={onBuildAnother}
            className="text-steel text-sm hover:text-amber-bourbon transition-colors mt-2"
          >
            Design another {item}
          </button>
        </div>
      </div>
    </div>
  )
}

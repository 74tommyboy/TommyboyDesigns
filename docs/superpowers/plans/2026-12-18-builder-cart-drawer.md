# Builder → Cart Drawer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Builders add to the cart and let the customer keep shopping.
**Spec:** `docs/superpowers/specs/2026-12-18-builder-cart-drawer-design.md`
**Constraints:** coaster quantity stays 1; no new dependencies; no test suite, so verify with `tsc`, lint, build and a browser run with the inquiry API mocked (no real inquiry or email).

## Review Focus
- Expired or completed stored cart: forgotten, a new one is created.
- Add clicked before the stored cart has loaded: stored items are kept.
- Network error during reload: stored ID is not discarded.
- Back button from checkout: cart is re-read.
- Storage blocked: cart still works for the session.

## Tasks
- [ ] `lib/shopify.ts`: `getCart(cartId: string): Promise<ShopifyCart | null>`
- [ ] `CartProvider.tsx`: persist and restore the cart ID; `addItem` throws if no cart comes back
- [ ] `CartDrawer.tsx`: Continue Shopping in footer; hide `_` attributes
- [ ] `components/custom/AddedToCart.tsx`; both wizards use `addItem` and show it
- [ ] Verify

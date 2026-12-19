# Keep shopping after using a builder

**Intent:** a customer who builds a custom tag or coaster can buy other products in the same order.

**Goals:** builders add to the site cart and open the drawer; the drawer offers Continue Shopping; the cart survives a refresh.
**Non-goals:** changing coaster pricing (stays one deposit per order); a pop-up on every add.

## Approaches
1. **Cart drawer (chosen):** same behaviour as regular products, and vacation mode applies.
2. In-builder choice screen: harder to miss, but a second pattern to maintain.
3. Pop-up on every add: an extra click where the drawer already does the job.

## Design
- Builders use `CartProvider.addItem`, then show a confirmation in place of the form (prevents resubmitting).
- Drawer: Continue Shopping under checkout; attributes starting with `_` are hidden.
- `CartProvider` stores the cart ID in `localStorage` and reloads the cart; a missing (completed or expired) cart is forgotten.

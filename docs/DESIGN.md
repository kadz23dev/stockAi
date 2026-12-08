# StockMind AI — UI/UX Design Specification

**Design direction:** Calm, precise, trustworthy retail operations SaaS  
**Primary users:** Store owners and inventory managers  
**Accessibility target:** WCAG 2.2 AA for core journeys

## 1. Design principles
1. Clarity before decoration: operators should understand what needs attention in seconds.
2. Explain every alert: show why an item is flagged and which data caused it.
3. Make the next action obvious: reorder, inspect batch, receive stock, or dismiss.
4. Never rely on color alone to communicate status.
5. Use realistic density: inventory tools need useful tables, not oversized empty cards.
6. Responsive by default: desktop-first operational dashboard, usable on mobile.

## 2. Visual system

### Color tokens
Use semantic tokens rather than hardcoded colors in components.

| Token | Suggested role |
|---|---|
| Background | Warm neutral / near-white |
| Surface | White |
| Text primary | Deep navy / charcoal |
| Text secondary | Muted slate |
| Primary | Accessible blue |
| Success | Green with text/icon |
| Warning | Amber with text/icon |
| Critical | Red with text/icon |
| Border | Light neutral |
| Focus | High-contrast visible outline |

Verify contrast ratios. Do not use pale status text on white backgrounds.

### Typography
- Use one readable sans-serif family.
- Establish clear heading, body, label, and numeric styles.
- Use tabular numerals for quantities and currency.
- Avoid very small text for table content.
- Keep line lengths comfortable.

### Spacing and shape
- Use a consistent 4px or 8px spacing scale.
- Use modest corner radii.
- Use subtle borders and restrained shadows.
- Avoid excessive gradients, glass effects, and animation.

## 3. Application shell
- Left sidebar on desktop with clear active state.
- Top bar with store context, page title, help, and account menu.
- Mobile navigation must remain keyboard accessible.
- Main content uses a consistent max-width and responsive grid.
- Every page includes a clear heading and primary action where applicable.

## 4. Navigation
P0 routes:
1. Overview (`/dashboard`)
2. Inventory (`/inventory`)
3. Sales (`/sales`)
4. Purchase Orders (`/purchases`)
5. Suppliers (`/suppliers`)
6. Insights (`/insights`)
7. Settings (`/settings`)

P1 route (only render in navigation if implemented):
- Reports (`/reports`)

Hide or omit unavailable features honestly; do not show dead navigation items.

## 5. Key screens

### Dashboard
Show:
- Inventory valuation.
- Low-stock item count.
- Stockout-risk count.
- Expiry-risk value.
- Recent stock movements.
- Demand trend.
- Prioritized recommendations.

Each KPI must include a definition or tooltip. Use a clear time window. Do not show fabricated live data.

### Inventory list
Columns:
- Product / SKU
- Category
- On-hand quantity
- Reorder point
- Status
- Next expiry (if batch tracked)
- Unit cost
- Actions

Requirements:
- Search, filters, sorting, pagination.
- Accessible table semantics.
- Mobile alternative such as cards or horizontally scrollable table with clear affordance.
- Empty state with an add-product action.

### Product detail
- Product identity and supplier.
- Current stock and reorder settings.
- Batch list and expiry dates.
- Sales history.
- Stock movement history.
- Current recommendation with calculation explanation.

### Sales entry
- Search/select product.
- Quantity input with validation.
- Clear available-stock indicator.
- Confirmation before committing.
- Success state showing updated stock.
- Error state for insufficient stock.

### Purchase orders
- Supplier and expected delivery date.
- Item list, quantity, and estimated cost.
- Draft / ordered / partially received / received / cancelled status.
- Receive flow must show quantity received and remaining quantity.

### Insights
Separate:
- Stockout risk.
- Expiry risk (including urgent warning for batches expiring on the store-local current date, and separate expired-batch disposal flags).
- Overstock (`days_of_supply > 45` or `sellable_on_hand > 2 * target_stock`) and dead stock (remaining stock with 0 sales in last 30 complete days), showing the exact triggering condition.
- Demand trend.

Each insight shows severity, evidence, assumptions, and suggested action. Display a data-quality warning if batch cost or historical sales data is missing.

### AI copilot
- Clearly label AI-generated explanations.
- Show the data period used.
- Ground responses in retrieved store data.
- Show “I don't have enough data” when applicable.
- Do not allow the AI to perform stock mutations or place orders.

## 6. Interaction states
Every data-driven screen must implement:
- Initial loading.
- Refreshing.
- Empty state.
- Validation error.
- Server/network error.
- Permission denied.
- Success feedback.
- Disabled/in-progress action state.

Do not use a toast as the only way to communicate a critical failure.

## 7. Accessibility requirements
- Semantic landmarks and heading order.
- Visible keyboard focus.
- Keyboard-operable menus, dialogs, and tables.
- Form labels and field-level error association.
- Accessible names for icon-only buttons.
- Status text plus icon/label, not color alone.
- Respect reduced-motion preferences.
- Charts must have adjacent text summaries or data tables.
- Test at 200% zoom and common mobile widths.
- Automated axe checks plus manual keyboard review.

## 8. Responsive behavior
- Desktop: persistent sidebar and dense tables.
- Tablet: collapsible sidebar and adaptive columns.
- Mobile: compact navigation, stacked KPIs, simplified tables/cards, full-width forms.
- Avoid horizontal page overflow.
- Touch targets should be comfortably sized.

## 9. Content and tone
Use plain operational language:
- “Likely to run out before next delivery” rather than “critical demand anomaly”.
- “Potential expiry exposure” rather than “guaranteed loss”.
- “Suggested order quantity” rather than “AI will buy”.
Use INR formatting only when the store currency is INR.

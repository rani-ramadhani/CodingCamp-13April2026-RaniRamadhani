# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a single-page, client-side web application built with plain HTML, CSS, and Vanilla JavaScript. There is no build step, no framework, and no backend. The app opens directly in a browser as a local file and persists all data in `localStorage`.

The core user flow is:
1. User fills in the Input_Form (name, amount, category) and submits.
2. The transaction is validated, added to an in-memory array, persisted to `localStorage`, and the UI (Transaction_List, Balance_Display, Chart) is refreshed.
3. User can delete any transaction, which removes it from memory, storage, and refreshes the UI.

Chart.js (v4) is loaded via CDN to render the pie chart. No other external dependencies exist.

---

## Architecture

The app follows a simple **data → render** pattern with no reactive framework. All state lives in a single in-memory array (`transactions`). Every mutation (add/delete) writes the full array to `localStorage` and then re-renders the affected UI components.

```
┌─────────────────────────────────────────────────────┐
│                    index.html                        │
│  ┌──────────────┐  ┌──────────────────────────────┐ │
│  │  Input_Form  │  │       Balance_Display         │ │
│  └──────┬───────┘  └──────────────────────────────┘ │
│         │          ┌──────────────────────────────┐ │
│         │          │      Transaction_List         │ │
│         │          └──────────────────────────────┘ │
│         │          ┌──────────────────────────────┐ │
│         │          │           Chart               │ │
│         │          └──────────────────────────────┘ │
└─────────┼───────────────────────────────────────────┘
          │
          ▼
┌─────────────────────┐
│      app.js         │
│                     │
│  transactions[]     │◄──── localStorage (on load)
│  addTransaction()   │────► localStorage (on add/delete)
│  deleteTransaction()│
│  renderAll()        │
│  validate()         │
│  storage.load()     │
│  storage.save()     │
└─────────────────────┘
          │
          ▼
┌─────────────────────┐
│  Chart.js (CDN)     │
└─────────────────────┘
```

**Data flow on add:**
`form submit → validate → build transaction object → push to transactions[] → storage.save() → renderAll()`

**Data flow on delete:**
`click delete → splice from transactions[] → storage.save() → renderAll()`

**Data flow on load:**
`DOMContentLoaded → storage.load() → transactions[] → renderAll()`

---

## Components and Interfaces

### File Structure

```
index.html
css/
  style.css
js/
  app.js
```

### index.html

Single HTML file containing:
- `<div id="balance-display">` — total balance section at the top
- `<form id="transaction-form">` — input form with `#item-name`, `#amount`, `#category`, submit button, and `<span>` elements for inline errors
- `<ul id="transaction-list">` — scrollable list container
- `<canvas id="spending-chart">` — Chart.js target
- `<script src="https://cdn.jsdelivr.net/npm/chart.js">` — CDN load before `app.js`
- `<script src="js/app.js">` — deferred or at end of body

### css/style.css

Handles layout, scrollable list (`max-height` + `overflow-y: auto`), form styling, error message visibility, and chart container sizing. No framework — plain CSS.

### js/app.js

All application logic in one file. Key functions:

| Function | Signature | Responsibility |
|---|---|---|
| `loadTransactions` | `() → Transaction[]` | Reads and parses `localStorage`; returns `[]` on error |
| `saveTransactions` | `(Transaction[]) → void` | Serializes array to `localStorage` |
| `validateForm` | `(FormData) → ValidationResult` | Returns `{ valid: boolean, errors: FieldErrors }` |
| `addTransaction` | `(name, amount, category) → Transaction` | Builds transaction object with generated `id` |
| `deleteTransaction` | `(id: string) → void` | Removes transaction by id, saves, re-renders |
| `renderBalance` | `(Transaction[]) → void` | Computes sum, updates DOM |
| `renderList` | `(Transaction[]) → void` | Rebuilds `<ul>` contents |
| `renderChart` | `(Transaction[]) → void` | Updates or creates Chart.js instance |
| `computeBalance` | `(Transaction[]) → number` | Pure: sums all amounts |
| `computeCategoryTotals` | `(Transaction[]) → CategoryTotals` | Pure: groups amounts by category |
| `formatCurrency` | `(number) → string` | Pure: formats to 2 decimal places |

---

## Data Models

### Transaction

```js
{
  id: string,        // crypto.randomUUID() or Date.now().toString()
  name: string,      // item name, non-empty
  amount: number,    // positive float
  category: "Food" | "Transport" | "Fun"
}
```

### ValidationResult

```js
{
  valid: boolean,
  errors: {
    name: string | null,    // error message or null
    amount: string | null,
    category: string | null
  }
}
```

### CategoryTotals

```js
{
  Food: number,
  Transport: number,
  Fun: number
}
```

### localStorage Schema

Key: `"expense-visualizer-transactions"`
Value: JSON-serialized `Transaction[]`

```json
[
  { "id": "1", "name": "Coffee", "amount": 3.50, "category": "Food" }
]
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid transaction submission grows the list

*For any* transaction list and any valid transaction input (non-empty name, positive numeric amount, valid category), calling `addTransaction` should result in the transaction list length increasing by exactly one.

**Validates: Requirements 1.2**

---

### Property 2: Invalid inputs are rejected

*For any* form submission where the name is empty, the amount is non-positive or non-numeric, or the category is missing, `validateForm` should return `valid: false` and the transaction list should remain unchanged.

**Validates: Requirements 1.4, 1.5**

---

### Property 3: Balance equals sum of all amounts

*For any* transaction list, `computeBalance` should return a value equal to the arithmetic sum of all `amount` fields in the list.

**Validates: Requirements 4.2, 4.3, 4.4, 4.5**

---

### Property 4: Category totals partition the full balance

*For any* transaction list, the sum of all values in `computeCategoryTotals` should equal `computeBalance` for the same list.

**Validates: Requirements 5.1**

---

### Property 5: Storage round-trip preserves transactions

*For any* transaction list, serializing it to `localStorage` via `saveTransactions` and then deserializing it via `loadTransactions` should produce a list that is deeply equal to the original.

**Validates: Requirements 6.1, 6.2, 6.3**

---

### Property 6: Delete removes exactly one transaction

*For any* transaction list containing a transaction with a given id, calling `deleteTransaction` with that id should produce a list that is exactly one element shorter and contains no transaction with that id.

**Validates: Requirements 3.2**

---

### Property 7: formatCurrency always produces two decimal places

*For any* non-negative number, `formatCurrency` should return a string whose decimal portion is exactly two digits.

**Validates: Requirements 4.2**

---

## Error Handling

Error handling is divided into two layers: **validation errors** (user-facing, shown inline in the UI) and **runtime/storage errors** (internal, handled silently or with a graceful fallback). The table below covers all error scenarios, what the user sees, what happens internally, and how the app recovers.

### Validation Errors (User-Facing)

These are caught by `validateForm` before any state mutation occurs. The transaction list is never modified on a validation failure.

| Scenario | User Sees | Internal Behavior | Recovery |
|---|---|---|---|
| Name field is empty on submit | Inline error: `"Item name is required"` next to the name field | `validateForm` returns `{ valid: false, errors: { name: "..." } }`; `addTransaction` is not called | User corrects the field and resubmits; error clears on next valid submit |
| Amount field is empty on submit | Inline error: `"Amount is required"` next to the amount field | Same as above; no transaction created | User fills in the amount and resubmits |
| Amount field contains only whitespace | Inline error: `"Amount is required"` (treated as empty after `.trim()`) | `validateForm` trims the value before parsing; whitespace-only strings fail the non-empty check | User enters a valid numeric value |
| Amount is zero or negative (e.g., `0`, `-5`) | Inline error: `"Amount must be a positive number"` | `parseFloat` result is checked with `<= 0`; rejected before object creation | User enters a positive value |
| Amount is non-numeric (e.g., `"abc"`, `"1.2.3"`) | Inline error: `"Amount must be a valid number"` | `isNaN(parseFloat(value))` check triggers rejection | User enters a valid numeric string |
| Category field is missing or has no selection | Inline error: `"Please select a category"` | `validateForm` checks that the value is one of `["Food", "Transport", "Fun"]` | User selects a valid option from the dropdown |
| Category value is tampered/invalid (e.g., via DevTools) | Inline error: `"Invalid category"` | `validateForm` performs an allowlist check; any value outside the three valid options is rejected | App ignores the submission; no transaction is created |
| All fields empty on submit | All three inline errors shown simultaneously | `validateForm` collects all field errors and returns them together | User fills in all fields and resubmits |

### Storage Errors (Internal / Silent)

These are caught at the storage layer. The user is not interrupted; the app degrades gracefully.

| Scenario | User Sees | Internal Behavior | Recovery |
|---|---|---|---|
| `localStorage` is unavailable (private/incognito mode, browser restriction) | Nothing — app loads normally | `loadTransactions` wraps `localStorage.getItem` in try/catch; returns `[]` on any exception | App runs in-memory only for the session; data is lost on page close; no error is surfaced to the user |
| `localStorage` quota exceeded on save | Nothing — the current session's in-memory state is unaffected | `saveTransactions` wraps `localStorage.setItem` in try/catch; exception is caught silently; in-memory `transactions[]` remains intact | The UI continues to reflect the current in-memory state; persistence is silently skipped for that operation |
| Malformed or corrupted JSON in `localStorage` | Nothing — app loads with an empty list | `JSON.parse` is wrapped in try/catch inside `loadTransactions`; any parse error returns `[]` | App starts fresh with an empty transaction list; the corrupted key is overwritten on the next successful save |
| `localStorage` key exists but contains a non-array value (e.g., a plain string or object) | Nothing — app loads with an empty list | After parsing, result is checked with `Array.isArray()`; non-array values are discarded and `[]` is returned | Same as malformed JSON recovery |
| Transaction id not found on delete (e.g., stale UI, double-click) | Nothing visible — the list remains unchanged | `deleteTransaction` filters by id; if no match exists, the array is unchanged; `saveTransactions` and `renderAll` are still called (no-op effect) | UI re-renders with the same state; no error is thrown |

### Runtime / CDN Errors

| Scenario | User Sees | Internal Behavior | Recovery |
|---|---|---|---|
| Chart.js CDN fails to load | A static fallback message in the chart area: `"Chart unavailable — could not load charting library"` | `renderChart` checks `typeof Chart !== 'undefined'` before attempting to instantiate; if false, the fallback message is injected into the chart container's `innerHTML` | All other features (form, list, balance) continue to work normally; chart area is non-functional for the session |
| `crypto.randomUUID` unavailable (very old browser) | Nothing — transaction is still added | `addTransaction` falls back to `Date.now().toString() + Math.random()` for id generation | Transaction is created with a fallback id; uniqueness is probabilistically guaranteed |

### Empty / Zero-Data States

These are not errors but expected boundary conditions that must be handled explicitly.

| Scenario | User Sees | Internal Behavior |
|---|---|---|
| No transactions exist (fresh load or all deleted) | Balance shows `$0.00`; transaction list shows a placeholder message (e.g., `"No transactions yet"`); chart renders an empty/placeholder state | `computeBalance([])` returns `0`; `renderList([])` injects a placeholder `<li>`; `renderChart([])` passes an empty dataset to Chart.js |
| All transactions belong to one category | Chart renders a single full-circle segment for that category | `computeCategoryTotals` returns `0` for the other two categories; Chart.js handles zero-value segments by omitting them |

---


### Property-Based Tests

Use a property-based testing library (e.g., [fast-check](https://github.com/dubzzz/fast-check) for JavaScript) with a minimum of **100 iterations per property**.

Each test is tagged with its design property for traceability:

| Tag format | `// Feature: expense-budget-visualizer, Property N: <property text>` |
|---|---|

**Property 1** — Generate random valid transaction inputs; assert list grows by 1.

**Property 2** — Generate invalid inputs (empty strings, zero/negative amounts, non-numeric strings); assert `validateForm` returns `valid: false` and list is unchanged.

**Property 3** — Generate random `Transaction[]`; assert `computeBalance` equals manual sum.

**Property 4** — Generate random `Transaction[]`; assert sum of `computeCategoryTotals` values equals `computeBalance`.

**Property 5** — Generate random `Transaction[]`; serialize then deserialize; assert deep equality.

**Property 6** — Generate random `Transaction[]` with at least one entry; pick a random id; delete it; assert list is shorter by 1 and id is absent.

**Property 7** — Generate random non-negative floats; assert `formatCurrency` output matches `/\.\d{2}$/`.

### Integration / Smoke Tests

- App loads in browser with no console errors (smoke)
- Transactions added in one session are present after page reload (integration)
- Chart renders when Chart.js CDN is available (smoke)

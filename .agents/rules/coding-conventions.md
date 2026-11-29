---
description: "Coding conventions for type checking and null/empty guards using lodash"
---

# Coding Conventions

## Prefer `lodash` for Type & Null/Empty Checks

- When checking types, `null`, `undefined`, or emptiness, **prefer `lodash` helpers** over raw JavaScript checks (`typeof`, `Array.isArray`, `=== null`, `== null`, `Boolean(...)`):
  - Nullability: `isNull`, `isUndefined`, `isNil`
  - Primitives & collections: `isString`, `isNumber`, `isBoolean`, `isArray`, `isPlainObject`, `isFunction`, `isEmpty`
- **Import style**: Always use named imports from `'lodash'`:
  ```ts
  import { isNull, isNil, isEmpty } from 'lodash';
  ```
- **Safe exceptions**:
  - **Never** use `isEmpty()` on `number` or `boolean` values (in Lodash, `isEmpty(0)` and `isEmpty(true)` both return `true`). Use `isNil` / `isNumber` / `isBoolean` instead.
  - Pure `boolean` flags (e.g. `loading`, `disabled`, `isPaid`, `expanded`) should still be checked directly (`if (loading)`, `!disabled`) for readability.

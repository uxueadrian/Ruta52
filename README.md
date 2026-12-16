# Control de Excursiones

Client-only financial control for a group-excursion business. Each trip is tracked independently: parameters, passenger registry, dated payments, and the money summary the organizer needs to know the van is covered and what the net profit is.

## Quick path

1. `npm install`
2. `npm run dev` and open the printed URL
3. Set the excursion parameters (price, deposit, van cost, other fixed costs)
4. Type passenger names in the last table row, then use `+ Abono` to record each payment with its date
5. `npm run build` for a production bundle in `dist/`

## How it is organized

| Area | Location | Rule |
| --- | --- | --- |
| Money math | `src/domain/metrics.ts` | Pure functions, zero React imports, fully unit tested |
| Data shape | `src/domain/types.ts` | `Abono`, `Pasajero`, `Excursion`, `EstadoApp` |
| Persistence | `src/domain/storage.ts` | `localStorage` key `ruta52gestion:v1`, defensive parse, never throws |
| Registry invariant | `src/domain/registro.ts` | The table always ends with one empty row |
| CSV export | `src/domain/csv.ts` | One file, six sections, UTF-8 BOM, RFC 4180 escaping, blank rows skipped |
| State | `src/App.tsx` | Only orchestrator: `useState` + `useMemo` + `useEffect` |

Payments (`abonos`) are the single source of truth. The "amount paid" cell is derived from the dated payment list and is never edited directly, which is what makes "collected today" meaningful and auditable.

## Checks

- [x] `npm run test` runs the unit tests
- [x] `npx tsc -b` type-checks with no errors
- [x] `npm run lint` runs oxlint
- [x] `npm run build` produces the production bundle

## Notes

- No backend, no accounts, no network calls. Data lives in this browser only.
- Use `Exportar JSON` as a backup and `Importar JSON` to restore it.
- `Exportar CSV` downloads the full report for every excursion (parameters, passengers, payments, recorded expenses, financial summary and routes), formatted for Excel.
The problem is that the financial engines `src/finance/pl.ts` and `src/finance/engine-browser.ts` are still using legacy logic (like checking if `stream.type === 'Recurring'` and using `stream.basePrice`, `stream.growthRate`, etc.) rather than fully adopting the Universal Driver Framework. The Universal Driver Framework populates the `stream.monthlyRevenue` array via `generateRevenueFromDrivers()` in `src/finance/driverEngine.ts`.

The engines are currently ignoring this dynamically generated `monthlyRevenue` array from the `generateRevenueFromDrivers()` function (which handles "users", "traffic", "transactions", "clients", "units", and "capacity" drivers) and trying to calculate it themselves based on legacy types.

However, as per the rules:
> In the Universal Driver Framework, if a `RevenueStream` does not have dynamically generated `monthlyRevenue` (e.g., manual streams without driver logic), P&L engines fallback to using `stream.basePrice || 0` for revenue calculations.
> Architecture Context: Driver engines dynamically generate a `monthlyRevenue` array on-the-fly, which the core P&L engines (`src/finance/pl.ts` and `src/finance/engine-browser.ts`) natively consume. All legacy type-based logic ('Recurring', 'One-time') has been completely removed from P&L engines.

### Plan:
1.  **Refactor `calculateMonthlyPL` in `src/finance/pl.ts`**:
    *   Remove `customerBases` map and legacy `stream.type === 'Recurring'` or `stream.type === 'One-time'` conditions.
    *   Instead, in the `for (const stream of scenario.revenueStreams)` loop:
        *   Check if `stream.monthlyRevenue` exists and has an entry for the current month (`month - 1` because `month` is 1-indexed in the loop). If so, use `stream.monthlyRevenue[month - 1]`.
        *   Fallback to `stream.basePrice || 0` if `monthlyRevenue` is not present.
    *   Remove legacy `growthRate` and `churnRate` calculations from this loop, as they are now handled by the driver engine.

2.  **Refactor `calculateMonthlyPL` in `src/finance/engine-browser.ts`**:
    *   Perform the exact same refactoring as in `pl.ts`. Remove `customerBases` and legacy type conditions, use `stream.monthlyRevenue[month - 1]` or fallback to `stream.basePrice || 0`.

3.  **Run Tests**:
    *   Run all tests, especially in `src/finance/` using `bun test src/finance/`.

4.  **Complete pre-commit steps and submit**.

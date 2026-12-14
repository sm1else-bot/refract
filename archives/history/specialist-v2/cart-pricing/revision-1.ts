type Line = {
  sku: string;
  quantity: number;
  unitCents: number;
};

/**
 * Calculates the total cost for each SKU in the basket, applying discounts and rounding half cents upward.
 * @param lines - An array of basket lines, each containing SKU, quantity, and unit price in cents.
 * @param discounts - A record of discounts keyed by SKU, where the value is an integer percentage in [0,100].
 * @returns An array of [sku, totalCents] pairs sorted by SKU.
 */
function solve(lines: Line[], discounts: Record<string, number>): [string, number][] {
  const totals: Record<string, number> = {};

  for (const line of lines) {
    if (line.quantity === 0) {
      continue;
    }

    const discount = discounts[line.sku] || 0;
    const subtotal = line.unitCents * line.quantity * (1 - discount / 100);
    const roundedSubtotal = Math.ceil(subtotal);

    totals[line.sku] = (totals[line.sku] || 0) + roundedSubtotal;
  }

  return Object.entries(totals).sort((a, b) => a[0].localeCompare(b[0])) as [string, number][];
}
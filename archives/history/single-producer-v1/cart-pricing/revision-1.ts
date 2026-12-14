type Line = { sku: string; quantity: number; unitCents: number };

/**
 * Groups basket lines by SKU and sums their integer-cent subtotals before applying discounts.
 * @param lines - Array of basket lines, each with SKU, quantity, and unit price in cents.
 * @param discounts - Object mapping SKUs to discount percentages (0-100).
 * @returns Array of [sku, totalCents] pairs sorted by SKU.
 */
function solve(lines: Line[], discounts: Record<string, number>): [string, number][] {
  const totals: Record<string, number> = {};

  // Group lines by SKU and sum their subtotals
  for (const line of lines) {
    if (line.quantity <= 0) continue; // Ignore zero-quantity lines
    const discount = discounts[line.sku] || 0;
    const subtotal = line.unitCents * line.quantity * (1 - discount / 100);
    totals[line.sku] = (totals[line.sku] || 0) + subtotal;
  }

  // Round half cents upward and sort by SKU
  const result = Object.entries(totals)
    .map(([sku, total]) => [sku, Math.ceil(total)] as [string, number])
    .sort((a, b) => a[0].localeCompare(b[0]));

  return result;
}
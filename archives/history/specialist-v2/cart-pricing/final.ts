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
  // Initialize an object to store the total cost for each SKU
  const totals: Record<string, number> = {};

  // Iterate over each line in the basket
  for (const line of lines) {
    // Skip lines with zero quantity
    if (line.quantity === 0) {
      continue;
    }

    // Get the discount for the current SKU, defaulting to 0 if not provided
    const discount = discounts[line.sku] || 0;
    // Calculate the subtotal for the current line
    const subtotal = line.unitCents * line.quantity * (1 - discount / 100);
    // Round the subtotal to the nearest integer, rounding half cents upward
    const roundedSubtotal = Math.ceil(subtotal);

    // Add the rounded subtotal to the total for the current SKU
    totals[line.sku] = (totals[line.sku] || 0) + roundedSubtotal;
  }

  // Convert the totals object to an array of [sku, totalCents] pairs and sort by SKU
  return Object.entries(totals).sort((a, b) => a[0].localeCompare(b[0])) as [string, number][];
}
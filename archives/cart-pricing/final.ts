type Line = { sku: string; quantity: number; unitCents: number };

/**
 * Calculates the total cost for each SKU in the basket, applying discounts and rounding half cents upward.
 * @param lines - An array of basket lines, each containing SKU, quantity, and unit price in cents.
 * @param discounts - A record of discounts keyed by SKU, where the value is the discount percentage.
 * @returns An array of tuples, each containing an SKU and its total cost in cents, sorted alphabetically by SKU.
 */
function solve(lines: Line[], discounts: Record<string, number>): [string, number][] {
  // Initialize an object to store the total cost for each SKU.
  const totals: Record<string, number> = {};

  // Iterate over each line in the basket.
  for (const line of lines) {
    // Skip lines with zero quantity.
    if (line.quantity === 0) {
      continue;
    }

    // Get the discount for the current SKU, defaulting to 0 if no discount is specified.
    const discount = discounts[line.sku] || 0;
    // Calculate the subtotal for the current line, applying the discount.
    const subtotal = line.unitCents * line.quantity * (1 - discount / 100);
    // Add the subtotal to the total for the current SKU, rounding half cents upward.
    totals[line.sku] = (totals[line.sku] || 0) + subtotal;
  }

  // Round the total for each SKU half cents upward.
  for (const sku in totals) {
    totals[sku] = Math.ceil(totals[sku]);
  }

  // Convert the totals object to an array of tuples and sort them alphabetically by SKU.
  return Object.entries(totals).sort((a, b) => a[0].localeCompare(b[0])) as [string, number][];
}
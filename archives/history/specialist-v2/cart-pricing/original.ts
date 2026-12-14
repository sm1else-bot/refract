type Line = { sku: string; quantity: number; unitCents: number };
function solve(lines: Line[], discounts: Record<string, number>): [string, number][] {
  const totals: Record<string, number> = {};
  for (const line of lines) {
    totals[line.sku] = line.unitCents * line.quantity * (1 - (discounts[line.sku] || 0) / 100);
  }
  return Object.entries(totals) as [string, number][];
}

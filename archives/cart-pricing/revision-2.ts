type Line = { sku: string; quantity: number; unitCents: number };

function solve(lines: Line[], discounts: Record<string, number>): [string, number][] {
  const totals: Record<string, number> = {};

  for (const line of lines) {
    if (line.quantity === 0) {
      continue;
    }

    const discount = discounts[line.sku] || 0;
    const subtotal = line.unitCents * line.quantity * (1 - discount / 100);
    totals[line.sku] = (totals[line.sku] || 0) + Math.ceil(subtotal);
  }

  return Object.entries(totals).sort((a, b) => a[0].localeCompare(b[0])) as [string, number][];
}
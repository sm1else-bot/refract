def solve(invoices, payments):
    paid = {}
    for p in payments:
        invoice_id = p['invoice']
        amount = int(float(p['amount']) * 100)
        paid[invoice_id] = paid.get(invoice_id, 0) + amount
    totals = {}
    for inv in invoices:
        due = int(float(inv['amount']) * 100) - paid.get(inv['id'], 0)
        if due > 0:
            totals[inv['customer']] = totals.get(inv['customer'], 0) + due
    return sorted([[name, amount] for name, amount in totals.items()], key=lambda x: x[0])
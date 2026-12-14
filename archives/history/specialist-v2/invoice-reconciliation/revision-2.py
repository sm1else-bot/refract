def solve(invoices, payments):
    """Calculate outstanding amounts per customer, clamping overpaid invoices to zero.

    Args:
        invoices: List of dictionaries containing invoice information, including 'id', 'customer', and 'amount'.
        payments: List of dictionaries containing payment information, including 'invoice' and 'amount'.

    Returns:
        List of lists containing customer names and their outstanding amounts in cents, sorted by customer name.
    """
    paid = {}
    for p in payments:
        invoice_id = p['invoice']
        amount = int(float(p['amount']) * 100)
        paid[invoice_id] = paid.get(invoice_id, 0) + amount
    totals = {}
    for inv in invoices:
        amount = int(float(inv['amount']) * 100)
        due = amount - paid.get(inv['id'], 0)
        if due > 0:
            totals[inv['customer']] = totals.get(inv['customer'], 0) + due
    return sorted([[name, amount] for name, amount in totals.items()], key=lambda x: x[0])

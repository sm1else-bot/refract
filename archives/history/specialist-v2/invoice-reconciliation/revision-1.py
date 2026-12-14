def solve(invoices, payments):
    """Calculate outstanding amounts per customer, clamping overpaid invoices to zero.

    Args:
        invoices: List of dictionaries containing invoice information, including 'id', 'customer', and 'amount'.
        payments: List of dictionaries containing payment information, including 'invoice' and 'amount'.

    Returns:
        List of lists containing customer names and their outstanding amounts in cents, sorted by customer name.
    """
    paid = {p['invoice']: float(p['amount']) for p in payments}
    totals = {}
    for inv in invoices:
        due = float(inv['amount']) - paid.get(inv['id'], 0)
        if due > 0:
            totals[inv['customer']] = totals.get(inv['customer'], 0) + due
    return sorted([[name, round(amount * 100)] for name, amount in totals.items()], key=lambda x: x[0])

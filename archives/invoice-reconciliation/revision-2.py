def solve(invoices, payments):
    # Convert invoice amounts to cents and create a dictionary of paid amounts
    paid = {p['invoice']: int(float(p['amount']) * 100) for p in payments}
    totals = {}
    for inv in invoices:
        # Convert invoice amount to cents and calculate the due amount
        due_cents = int(float(inv['amount']) * 100) - paid.get(inv['id'], 0)
        # Clamp overpaid invoices to zero
        due_cents = max(due_cents, 0)
        # Sum outstanding amounts per customer
        totals[inv['customer']] = totals.get(inv['customer'], 0) + due_cents
    # Filter out customers with zero or negative balances and sort by customer name
    result = [[name, amount] for name, amount in totals.items() if amount > 0]
    result.sort(key=lambda x: x[0])
    return result

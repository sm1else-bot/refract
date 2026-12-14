def solve(invoices, payments):
    paid = {p['invoice']: float(p['amount']) for p in payments}
    totals = {}
    for inv in invoices:
        due = float(inv['amount']) - paid.get(inv['id'], 0)
        totals[inv['customer']] = due
    return [[name, round(amount * 100)] for name, amount in totals.items() if amount > 0]
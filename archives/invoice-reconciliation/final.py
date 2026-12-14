def solve(invoices, payments):
    """
    Calculate the outstanding amounts per customer based on invoices and payments.

    Args:
        invoices (list of dict): A list of dictionaries where each dictionary represents an invoice.
            Each invoice dictionary should have the following keys:
            - 'id' (str): The unique identifier for the invoice.
            - 'customer' (str): The name of the customer.
            - 'amount' (str): The amount of the invoice in decimal currency format.
        payments (list of dict): A list of dictionaries where each dictionary represents a payment.
            Each payment dictionary should have the following keys:
            - 'invoice' (str): The unique identifier of the invoice the payment is for.
            - 'amount' (str): The amount of the payment in decimal currency format.

    Returns:
        list of list: A sorted list of lists where each inner list contains the customer name and the outstanding amount in cents.
            The list is sorted by customer name.
    """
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
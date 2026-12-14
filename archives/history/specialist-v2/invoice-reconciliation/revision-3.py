def solve(invoices, payments):
    """Calculate outstanding amounts per customer, clamping overpaid invoices to zero.

    Args:
        invoices: List of dictionaries containing invoice information, including 'id', 'customer', and 'amount'.
        payments: List of dictionaries containing payment information, including 'invoice' and 'amount'.

    Returns:
        List of lists containing customer names and their outstanding amounts in cents, sorted by customer name.
    """
    # Initialize a dictionary to store the total paid amounts for each invoice
    paid = {}
    for p in payments:
        invoice_id = p['invoice']
        # Convert the payment amount from a string to an integer in cents
        amount = int(float(p['amount']) * 100)
        # Sum the payments for each invoice, ignoring payments for unknown invoices
        paid[invoice_id] = paid.get(invoice_id, 0) + amount
    
    # Initialize a dictionary to store the total outstanding amounts for each customer
    totals = {}
    for inv in invoices:
        # Convert the invoice amount from a string to an integer in cents
        amount = int(float(inv['amount']) * 100)
        # Calculate the outstanding amount for the invoice, clamping overpaid invoices to zero
        due = amount - paid.get(inv['id'], 0)
        if due > 0:
            # Sum the outstanding amounts for each customer
            totals[inv['customer']] = totals.get(inv['customer'], 0) + due
    
    # Return the list of customers with positive balances, sorted by customer name
    return sorted([[name, amount] for name, amount in totals.items()], key=lambda x: x[0])

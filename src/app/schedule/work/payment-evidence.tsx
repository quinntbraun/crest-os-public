type Props = {
  kind: string | undefined;
  namespace: string;
  id: string;
  reference: string;
  changeNamespace: (value: string) => void;
  changeId: (value: string) => void;
  changeReference: (value: string) => void;
  statement?: boolean;
};

// Paper evidence has an explicit namespace. Never invent a transaction ID,
// a bank debit or a voucher number for a physical exchange.
export function evidenceNamespace(kind: string | undefined, namespace: string) {
  if (kind === 'cash') return 'cash_voucher';
  if (kind === 'checks') return 'check_dishonor';
  return namespace.trim();
}

export function PaymentEvidence({
  kind,
  namespace,
  id,
  reference,
  changeNamespace,
  changeId,
  changeReference,
  statement,
}: Props) {
  const cash = kind === 'cash',
    held = kind === 'checks';
  const idLabel = cash ? 'Cash voucher ID' : held ? 'Returned check notice ID' : 'Transaction ID';
  const referenceLabel = cash
    ? 'Voucher or receipt reference'
    : held
      ? 'Dishonor notice or check reference'
      : statement
        ? 'Statement reference'
        : 'Reference as shown on the account';
  return (
    <>
      {!cash && !held && (
        <label>
          Reference type
          <input
            required
            maxLength={80}
            value={namespace}
            onChange={(e) => changeNamespace(e.target.value)}
          />
        </label>
      )}
      <label>
        {idLabel}
        <input required maxLength={200} value={id} onChange={(e) => changeId(e.target.value)} />
      </label>
      <label>
        {referenceLabel}
        {statement ? (
          <input
            required
            maxLength={1000}
            value={reference}
            onChange={(e) => changeReference(e.target.value)}
          />
        ) : (
          <textarea
            required
            maxLength={1000}
            rows={2}
            value={reference}
            onChange={(e) => changeReference(e.target.value)}
          />
        )}
      </label>
    </>
  );
}

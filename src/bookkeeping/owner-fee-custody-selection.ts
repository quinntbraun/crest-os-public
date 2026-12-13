import { customerUuid } from '../customer/customer-contract';
import { isFinanceCents } from './finance-inclusive-charge';
import { parseCustodyExpenseSlices } from './expenses/owner-custody-expense-contract';
type Origin = Readonly<{
  id: string;
  ownerId: string;
  channelId: string | null;
  effectiveOn: string;
  slices: readonly Readonly<{ offsetCents: string; cents: string }>[];
}>;
// Review exact loaded ranges before submission. Never replace spent sources on retry.
export const selectOwnerFeeCustodySources = selectOwnerCustodySources;
export function selectOwnerCustodySources(
  funds: readonly Origin[],
  channel: Readonly<{ id: string; ownerId: string }>,
  cents: string,
) {
  if (!customerUuid(channel.id) || !customerUuid(channel.ownerId) || !isFinanceCents(cents))
    throw Error('OWNER_FEE_SELECTION_REQUIRED');
  let remaining = BigInt(cents);
  const selected: { lotId: string; offsetCents: string; cents: string }[] = [];
  for (const lot of [...funds]
    .filter((lot) => lot.ownerId === channel.ownerId && lot.channelId === channel.id)
    .sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn) || a.id.localeCompare(b.id))) {
    for (const slice of lot.slices) {
      if (remaining === 0n) break;
      const count = BigInt(slice.cents) < remaining ? BigInt(slice.cents) : remaining;
      if (count <= 0n || selected.length >= 256) throw Error('OWNER_FEE_SELECTION_REQUIRED');
      selected.push({ lotId: lot.id, offsetCents: slice.offsetCents, cents: count.toString() });
      remaining -= count;
    }
    if (remaining === 0n) break;
  }
  if (remaining !== 0n) throw Error('OWNER_FEE_CUSTODY_INSUFFICIENT');
  return parseCustodyExpenseSlices(selected, true);
}

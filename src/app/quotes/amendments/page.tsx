import { customerUuid } from '../../../customer/customer-contract';
import { QuoteAmendmentWorkspace } from './workspace';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export default async function QuoteAmendmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ family?: string | string[] }>;
}) {
  const { family } = await searchParams;
  return (
    <main className="customers services-workspace">
      <h1>Quote amendments</h1>
      <QuoteAmendmentWorkspace initialFamily={customerUuid(family) ? family : null} />
    </main>
  );
}

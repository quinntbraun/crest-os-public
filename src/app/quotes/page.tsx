import { QuoteScreen } from './quotes';
import { customerUuid } from '../../customer/customer-contract';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export default async function QuotesPage({
  searchParams,
}: {
  searchParams: Promise<{ customer?: string | string[]; from?: string | string[] }>;
}) {
  const { customer, from } = await searchParams;
  return (
    <main className="customers services-workspace">
      <h1>Quotes</h1>
      {from === 'schedule' && (
        <div className="booking-from-quote">
          <p>
            Open an accepted quote to book a visit. For new work, create a quote and record the customer’s
            acceptance first.
          </p>
          <a href="/schedule">Back to schedule</a>
        </div>
      )}
      <QuoteScreen initialCustomerId={customerUuid(customer) ? customer : null} />
    </main>
  );
}

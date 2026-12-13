import { legacyActions } from '../../../../bookkeeping/legacy-input';
import { Details, Lines } from '../books/review';
import { money } from '../books/entry';
import { Confirm } from '../books/controls';
import type { Preview } from './entry';
import s from '../books/books.module.css';
export function Summary({ data, expanded = false }: { data: Preview; expanded?: boolean }) {
  const { input, review } = data;
  return (
    <>
      <div className={s.between}>
        <strong>{legacyActions[input.kind]}</strong>
        <span className={s.amount}>{money(input.cents)}</span>
      </div>
      <p>
        {input.effectiveOn} · {input.caseReference}
      </p>
      <p>{input.reason}</p>
      {review.rootId === null ? (
        <>
          <p>Evidence only. Recording this receipt creates no invoice, income or journal entry.</p>
          <Details items={{ availableCents: review.availableCents, openingDate: review.cutoverOn }} />
        </>
      ) : (
        <>
          <p>
            Invoice {review.invoice} · {review.line} · {review.component}
            {review.dueOn && (
              <>
                {' '}
                · Due <time dateTime={review.dueOn}>{review.dueOn}</time>
              </>
            )}
          </p>
          <div className={s.between}>
            <span>
              Net <strong>{money(review.netCents)}</strong>
            </span>
            <span>
              Discount <strong>{money(review.discountCents)}</strong>
            </span>
            <span>
              Tax <strong>{money(review.taxCents)}</strong>
            </span>
          </div>
          <small>
            {review.jurisdiction} ·{' '}
            {review.taxBasis === 'inclusive'
              ? 'Tax included'
              : review.taxBasis === 'exempt'
                ? 'Exempt'
                : 'Not taxable'}
          </small>
          {review.money && (
            <p>
              {review.money.label} · {money(review.money.signedCents)}
              {input.feeCents !== '0' ? ' after a ' + money(input.feeCents) + ' fee' : ''}
            </p>
          )}
          <Lines lines={review.lines} />
        </>
      )}
      <details className={s.group} open={expanded}>
        <summary>Original references and evidence</summary>
        <Details
          items={{
            ...input.detail,
            ...(review.rootId !== null
              ? { firstCent: review.originalFirstCent, lastCent: review.originalLastCent }
              : {}),
            money: input.money,
            feeIdentity: input.feeIdentity,
            evidence: input.evidence,
            approval: input.approval,
            reviewSha256: review.sha256,
          }}
        />
      </details>
    </>
  );
}
export function Review({ data, save, edit }: { data: Preview; save: () => void; edit: () => void }) {
  const recording = data.input.kind === 'register';
  return (
    <form
      className={s.sheet}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Summary data={data} expanded />
      <Confirm name="review">
        {recording
          ? 'I checked the receipt, all allocations and the opening balances.'
          : 'I checked the source, amounts and journal. Post this adjustment once.'}
      </Confirm>
      <div className={s.row}>
        <button type="submit">{recording ? 'Record earlier payment' : 'Post adjustment'}</button>
        <button type="button" className="secondary" onClick={edit}>
          Edit details
        </button>
      </div>
    </form>
  );
}

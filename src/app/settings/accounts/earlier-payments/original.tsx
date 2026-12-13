import { useRef, useState } from 'react';
import { Cash, Confirm, Day, Field, Select } from '../books/controls';
import { money, toCents } from '../books/entry';
import s from '../books/books.module.css';

function Part({
  index,
  id,
  through,
  remove,
}: {
  index: number;
  id: number;
  through: string;
  remove: () => void;
}) {
  const key = 'part' + id;
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [split, setSplit] = useState(false);
  const [net, setNet] = useState(''),
    [tax, setTax] = useState('0.00');
  const total = () => {
    try {
      return money(String(BigInt(toCents(net)) + BigInt(toCents(tax))));
    } catch {
      return '—';
    }
  };
  return (
    <fieldset className={s.document}>
      <legend>Original charge · Part {index + 1}</legend>
      <input type="hidden" name="part" value={key} />
      <div className={s.grid}>
        <Field name={key + '-invoice'} label="Invoice number" />
        <Field name={key + '-line'} label="Line reference" limit={120} />
        <Select
          name={key + '-kind'}
          label="Charge type"
          items={{ service: 'Service', tip: 'Tip' }}
          onChange={setKind}
        />
        <Field name={key + '-description'} label="Description" limit={500} />
        <Day name={key + '-chargedOn'} label="Charge date" max={through} />
        {kind === 'service' && <Day name={key + '-dueOn'} label="Original due date, if known" optional />}
        <Cash name={key + '-net'} label="Full line after discount, before tax" onChange={setNet} />
        {kind === 'service' && (
          <Cash name={key + '-discount'} label="Original line discount" initial="0.00" />
        )}
        <Cash name={key + '-tax'} label="Original tax on this line" initial="0.00" onChange={setTax} />
        <Select
          name={key + '-taxBasis'}
          label="Original tax treatment"
          items={{ nontaxable: 'Not taxable', exempt: 'Exempt', inclusive: 'Tax included in total' }}
        />
        <Field name={key + '-jurisdiction'} label="Tax jurisdiction" limit={120} />
        <Select
          name={key + '-status'}
          label="Status before opening"
          items={{
            settled: 'Paid and still settled',
            credited: 'Already credited',
            refunded: 'Already refunded',
            failed: 'Already failed',
          }}
          onChange={setStatus}
        />
        {status && status !== 'settled' && (
          <>
            <Day name={key + '-closedOn'} label="Prior adjustment date" max={through} />
            <Field name={key + '-history'} label="Prior adjustment record" limit={500} />
          </>
        )}
      </div>
      <div className={s.between}>
        <strong>Full line including tax · {total()}</strong>
        {index > 0 && (
          <button type="button" className="secondary" onClick={remove}>
            Remove part {index + 1}
          </button>
        )}
      </div>
      <label className={s.check}>
        <input
          type="checkbox"
          name={key + '-split'}
          checked={split}
          onChange={(e) => setSplit(e.currentTarget.checked)}
        />
        <span>This part covers only a portion of the line.</span>
      </label>
      {split && (
        <>
          <p>
            Use the original allocation order. For the last $30 of a $100 line, enter $70 before this part and
            $30 for this part.
          </p>
          <div className={s.grid}>
            <Cash name={key + '-offset'} label="Line amount before this part" initial="0.00" />
            <Cash name={key + '-portion'} label="Amount of this part" />
          </div>
        </>
      )}
    </fieldset>
  );
}
export function Original({ through }: { through: string }) {
  const [parts, setParts] = useState([1]);
  const serial = useRef(1);
  return (
    <>
      <div className={s.grid}>
        <Field name="source" label="Original ledger or provider" limit={120} />
        <Field name="receipt" label="Original receipt ID" />
      </div>
      <p>
        Include every part paid by this receipt, including tips and amounts already refunded. Use separate
        parts for different statuses on the same line.
      </p>
      {parts.map((id, index) => (
        <Part
          key={id}
          through={through}
          id={id}
          index={index}
          remove={() => setParts(parts.filter((n) => n !== id))}
        />
      ))}
      {parts.length < 200 && (
        <button className="secondary" type="button" onClick={() => setParts([...parts, ++serial.current])}>
          Add another part
        </button>
      )}
      <Confirm name="bridge">
        I checked the original receipt against the approved opening balances. None of these amounts is counted
        twice.
      </Confirm>
    </>
  );
}

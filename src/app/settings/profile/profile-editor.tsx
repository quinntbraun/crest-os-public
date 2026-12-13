'use client';
import { useId, useRef, useState, type ReactNode } from 'react';
import {
  defaultReviewCopy,
  defaultArrivalCopy,
  emptyPreferences,
  preferenceChange,
  validDiscountAmount,
  validWebAddress,
  type OwnerProfile,
  type PreferenceChange,
  type DiscountPreset,
} from '../../../operations/owner-preferences-contract';

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="profile-section">
      <header>
        <h2>{title}</h2>
        <p>{hint}</p>
      </header>
      <div className="profile-fields">{children}</div>
    </section>
  );
}
type Line = DiscountPreset & { row: number };
function Discounts({ lines, change }: { lines: readonly Line[]; change: (values: Line[]) => void }) {
  const next = useRef(lines.length);
  const update = (row: number, patch: Partial<Line>) =>
    change(lines.map((l) => (l.row === row ? { ...l, ...patch } : l)));
  return (
    <>
      {lines.map((line, i) => (
        <fieldset key={line.row} className="profile-discount">
          <legend>Discount {i + 1}</legend>
          <label>
            Name
            <input
              maxLength={80}
              required
              value={line.label}
              onChange={(e) => update(line.row, { label: e.target.value })}
            />
          </label>
          <div className="profile-pair">
            <label>
              Type
              <select
                value={line.kind}
                onChange={(e) =>
                  update(line.row, { kind: e.target.value === 'fixed' ? 'fixed' : 'percent', amount: '' })
                }
              >
                <option value="percent">Percentage</option>
                <option value="fixed">Fixed amount</option>
              </select>
            </label>
            <label>
              {line.kind === 'fixed' ? 'Amount (USD)' : 'Percentage'}
              <input
                inputMode="decimal"
                maxLength={24}
                required
                value={line.amount}
                onChange={(e) => update(line.row, { amount: e.target.value })}
              />
            </label>
          </div>
          <div className="profile-split">
            <label className="profile-active">
              <input
                type="checkbox"
                checked={line.active}
                onChange={(e) => update(line.row, { active: e.target.checked })}
              />
              Active
            </label>
            <button
              type="button"
              className="secondary"
              onClick={() => change(lines.filter((l) => l.row !== line.row))}
            >
              Remove discount
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className="secondary"
        disabled={lines.length >= 50}
        onClick={() =>
          change([...lines, { label: '', kind: 'percent', amount: '', active: true, row: next.current++ }])
        }
      >
        Add discount
      </button>
    </>
  );
}
type Key = 'reviewTemplate' | 'arrivalTemplate' | 'bookingTemplate';
const examples: readonly [Key, string, string, string, string][] = [
  ['reviewTemplate', 'Thank you and review', '{review_url}', defaultReviewCopy, 'https://example.com/review'],
  ['arrivalTemplate', 'On the way', '{eta}', defaultArrivalCopy, 'Estimated arrival around 2:30 PM.'],
  [
    'bookingTemplate',
    'Appointment confirmation',
    '{appointment}',
    '{appointment}',
    'Your detailing appointment is confirmed for Friday at 10 AM.',
  ],
];
function Template({
  name,
  title,
  tag,
  standard,
  sample,
  value,
  link,
}: {
  name: Key;
  title: string;
  tag: string;
  standard: string;
  sample: string;
  value: string | null;
  link: string;
}) {
  const [text, setText] = useState(value ?? '');
  const hint = useId();
  const preview = (text.trim() || standard).replace(tag, () =>
    name === 'reviewTemplate' && link.trim() ? link.trim() : sample,
  );
  return (
    <div className="profile-template">
      <label>
        {title}
        <textarea
          name={name}
          rows={3}
          maxLength={1200}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={standard}
          aria-describedby={hint}
        />
      </label>
      <p id={hint}>
        Include <code>{tag}</code> once or leave blank for the standard message.
      </p>
      <details>
        <summary>Preview example</summary>
        <p>{preview}</p>
      </details>
    </div>
  );
}
const optional = (text: string) => text.trim() || null;
function knownZones(zone: string) {
  const values = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return [...new Set([zone, 'UTC', ...values])];
}

export function ProfileEditor({
  profile,
  pending,
  canSave,
  save,
}: {
  profile: OwnerProfile;
  pending: boolean;
  canSave: boolean;
  save: (body: PreferenceChange) => void;
}) {
  const original = profile.version?.preferences ?? emptyPreferences;
  const [reviewLink, setReviewLink] = useState(original.reviewUrl ?? '');
  const [lines, setLines] = useState<Line[]>(() => original.discounts.map((d, row) => ({ ...d, row })));
  const [error, setError] = useState('');
  const [zones] = useState(() => (profile.zoneEditable ? knownZones(profile.timezone) : []));
  const [zone, setZone] = useState(profile.timezone);
  const hint = useRef<HTMLParagraphElement>(null);
  function report(message: string) {
    setError(message);
    hint.current?.focus();
  }
  function apply(form: HTMLFormElement) {
    if (!canSave) return;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? '').trim();
    const methods = value('methods')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const website = optional(value('website')),
      reviewUrl = optional(reviewLink);
    if (!validWebAddress(website) || !validWebAddress(reviewUrl))
      return report('Use a complete HTTPS address without a login, port or spaces for each link.');
    if (
      methods.length > 20 ||
      methods.some((s) => [...s].length > 80) ||
      new Set(methods.map((m) => m.toLowerCase())).size !== methods.length
    )
      return report('Enter up to 20 different payment methods, one per line, up to 80 characters each.');
    for (const [name, title, tag] of examples) {
      const template = value(name);
      if (template && (!template.includes(tag) || /[{}\n\r]/.test(template.replace(tag, ''))))
        return report(
          title + ' needs one ' + tag + ' in a single paragraph. Clear the text to use the standard message.',
        );
    }
    const discounts = lines.map(({ label, kind, amount, active }) => ({
      label: label.trim(),
      kind,
      amount: amount.trim(),
      active,
    }));
    if (new Set(discounts.map((d) => d.label.toLowerCase())).size !== discounts.length)
      return report('Use a different name for each discount.');
    const index = discounts.findIndex((d) => !d.label || !validDiscountAmount(d.kind, d.amount));
    if (index >= 0)
      return report(
        'Check discount ' +
          (index + 1) +
          '. Give it a name and enter a positive dollar amount or a percentage up to 100.',
      );
    const prefs = {
      displayName: optional(value('displayName')),
      phone: optional(value('phone')),
      email: optional(value('email')),
      address: optional(value('address')),
      website,
      reviewUrl,
      methods,
      discounts,
      reviewTemplate: optional(value('reviewTemplate')),
      arrivalTemplate: optional(value('arrivalTemplate')),
      bookingTemplate: optional(value('bookingTemplate')),
    };
    if (
      profile.version &&
      profile.version.businessVersion === profile.businessVersion &&
      zone === profile.timezone &&
      (Object.keys(prefs) as (keyof typeof prefs)[]).every(
        (key) => JSON.stringify(prefs[key]) === JSON.stringify(original[key]),
      )
    )
      return report('Your profile is already up to date.');
    try {
      const command = preferenceChange({
        action: 'update',
        revision: profile.version?.revision ?? 0,
        businessVersion: profile.businessVersion,
        timezone: zone,
        preferences: prefs,
        reason: value('reason'),
      });
      setError('');
      save(command);
    } catch {
      report(
        'Check your phone, email, text lengths and reason for saving. Keep each message in one paragraph.',
      );
    }
  }
  return (
    <form
      className="profile-form"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        apply(e.currentTarget);
      }}
      onChange={() => setError('')}
    >
      <fieldset disabled={pending} className="profile-form-fields">
        <legend className="visually-hidden">Business profile details</legend>
        <Section
          title="Contact details"
          hint="Use the details you share with customers. Your legal name is managed in Business settings."
        >
          <label>
            Display name
            <input
              name="displayName"
              maxLength={160}
              defaultValue={original.displayName ?? ''}
              placeholder={profile.legalName}
              autoComplete="organization"
            />
          </label>
          <div className="profile-pair">
            <label>
              Business phone
              <input type="tel" name="phone" maxLength={60} defaultValue={original.phone ?? ''} />
            </label>
            <label>
              Business email
              <input type="email" name="email" maxLength={254} defaultValue={original.email ?? ''} />
            </label>
          </div>
          <label>
            Business address
            <input name="address" defaultValue={original.address ?? ''} maxLength={500} />
          </label>
          <label>
            Website
            <input
              type="url"
              name="website"
              maxLength={2048}
              defaultValue={original.website ?? ''}
              placeholder="https://"
            />
          </label>
          {profile.zoneEditable ? (
            <>
              <label>
                Business time zone
                <select value={zone} onChange={(e) => setZone(e.target.value)}>
                  {zones.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
              {zone !== profile.timezone && (
                <label className="profile-active">
                  <input required type="checkbox" key={zone} />
                  Use {zone} for appointments and reports
                </label>
              )}
            </>
          ) : (
            <p>
              The time zone is fixed once business activity begins. A change needs a review of appointments
              and reporting periods.
            </p>
          )}
        </Section>
        <Section
          title="Customer messages"
          hint="These drafts are for you to check and send. Saving a template leaves earlier messages unchanged."
        >
          <label>
            Review link
            <input
              type="url"
              name="reviewUrl"
              maxLength={2048}
              value={reviewLink}
              onChange={(e) => setReviewLink(e.target.value)}
              placeholder="https://"
            />
          </label>
          {examples.map(([name, title, tag, standard, sample]) => (
            <Template
              key={name}
              {...{ name, title, tag, standard, sample }}
              link={reviewLink}
              value={original[name]}
            />
          ))}
        </Section>
        <Section
          title="Accepted payments"
          hint="List the methods customers can use. Set up the accounts that receive money separately."
        >
          <label>
            Payment methods, one per line
            <textarea rows={3} name="methods" defaultValue={original.methods.join('\n')} maxLength={1800} />
          </label>
          <p>Use short labels only. Keep card details and account numbers out of this list.</p>
          <a href="/settings/accounts/channels">Review money channels</a>
        </Section>
        <Section
          title="Discounts"
          hint="Active options appear when you edit a quote. Choose one to fill in the amount, then adjust it if needed."
        >
          <Discounts lines={lines} change={setLines} />
        </Section>
        <Section
          title="Save a version"
          hint="Each save takes effect immediately and keeps the previous version in your history."
        >
          <label>
            Reason for saving
            <input name="reason" required maxLength={500} />
          </label>
          <p ref={hint} tabIndex={-1} className="profile-error" role="alert">
            {error}
          </p>
          <button disabled={!canSave} type="submit">
            {pending ? 'Please wait…' : 'Save profile'}
          </button>
          {!canSave && !pending && <p>Check the access notice at the top of this page before saving.</p>}
        </Section>
      </fieldset>
    </form>
  );
}

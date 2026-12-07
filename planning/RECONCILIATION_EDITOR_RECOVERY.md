# Statement editor and original-save recovery

Implemented source: a966ffdfa16a4793781f05eeb4353d02919e95ef.

The existing test-only opening/report capability now exposes a selected-statement
editor in Accounting. It uses the authoritative directory, rows, source balances,
predecessor and retained history. Owners can allocate ordinary transactions and
opening items, save an ordinary-match draft, explain each outstanding amount,
check the complete reconciliation and explicitly approve its exact reviewed plan.
Signed amounts use integer cents. Lists are bounded/paged, controls fit phone
widths, and source hashes and previous approvals remain inspectable. The existing
production capability gate has not been opened.

Before a write, the tab retains only an opaque original-operation reference in
session storage. An interrupted or unconfirmed response blocks further editor
writes until its original result is checked. A committed original clears that
exact reference without repeating the write. An absent result does not clear it.
An explicitly reviewed abandonment requires recent owner authority and appends a
retained operation/audit decision that prevents the delayed original applying.
It never deletes or replaces a committed draft/approval. Fresh authority and the
original recovery epoch are distinct. Private screen state clears on hiding or
leaving the page; business/session binding changes remount the editor.

The new held proposal is
`proposals/20270330180000_reconciliation_original_recovery.sql`. It retains the
existing operation uniqueness fence and audit controls, adds narrow role grants,
and independently checks retirement proof at deferred commit. Registered schema
143 is unchanged. This is not an adopted migration or owner installation.

## Executed evidence

- Five focused suites: 51 cases passed on the implemented source.
- `.local/reconciliation-editor/result.json`: actual isolated PostgreSQL journey
  passed, source stable, owned cleanup awaited. In addition to the existing full
  opening/ordinary/consecutive-statement journey, it recovered the exact original
  draft after a newer revision, recovered the original approval after renewal,
  refused to retire an already committed approval, retained/replayed abandonment
  decisions for absent drafts and approvals, refused delayed original writes and
  mismatched references, and preserved financial event/entry/line counts. Web-role
  retirement was refused.
- `.local/reconciliation-editor-build/result.json`: actual Next/Node production
  build passed on the same unchanged source, including TypeScript validation.
- `.local/reconciliation-editor-visual-c/result.json`: four actual-component
  browser journeys passed at 1280 and 390 pixels. Each width covered a recorded
  approval with a lost response and an absent approval explicitly abandoned after
  reload. Actual opaque storage, reference clearing, hidden-page private clearing
  and no horizontal overflow were checked. The phone screenshot was inspected.
  The first two harness attempts used an incorrect exact accessible-name selector
  for a select whose wrapping label included its options; the corrected role/name
  selector passed without any application change.

The component checks mock the finance boundary; they are not genuine MFA/database
HTTP or physical iPhone acceptance. Prior affected lint passed before this source
checkpoint. No remote CI, publication, provider setup or production activation was
performed. Local evidence is ignored and is not a published release artifact.

## Remaining launch dependencies

The general original-save review registry does not yet route these finance
references; recovery is currently available inside Accounting. Other financial
pending operations also need a coherent discoverability/recovery review. Complete
source/export dictionaries, neutral reimport, independent restore and compatible
recovery-profile adoption must include the entire held chain before installation.
Detailed dated reporting/source navigation, corrective/descendant refund work,
remaining opening screens, period close, intraday/supplier requirements, genuine
device acceptance and the exact release/owner/provider/backup activation gates
remain. This editor does not establish full V1 or real-use readiness.

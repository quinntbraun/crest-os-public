# Accounting pending-reference discovery

Source bc041e5e6d20bff579630bbd63817bdd456fbf29 adds a read-only accounting
reference inventory to the general interrupted-save page and an expandable
section in Accounting. It recognizes the 23 fixed finance reference keys and
seven business-scoped opening/statement key families currently used by those
workflows. Multiple business-scoped references collapse into a single static
workflow label; no business identity or stored value is returned by discovery.

The inventory only identifies retained references. It does not assert that a
command failed, succeeded, is current, or belongs to the authenticated business.
Malformed retained values still produce the same static workflow link; the
domain's strict parser and fresh authority checks must handle the original.
Unavailable browser storage is reported as unavailable rather than an empty
inventory. There is no new write, automatic retry, retirement or clear action.
Every link is a fixed internal destination. Job/customer actions require opening
the original record in that destination; exact record routing is not implemented
by this discovery layer. No reference content is copied into navigation URLs.

Initial deferred reading avoids server-side browser access. Refresh, page restore,
focus and storage events update the list; hiding/leaving clears the displayed
inventory. Same-page domain writes require the explicit Refresh references
button because browsers do not emit storage events to the writing document.
References remain per-tab; this does not establish durable cross-device recovery.

Executed checks on the implemented source:

- Four focused cases cover the actual reconciliation pending store, preserving
  references, malformed/private values, scoped identity/value exclusion and
  inaccessible storage.
- Full TypeScript and affected ESLint checks passed.
- Actual Next/Node production build passed with stable clean source:
  `.local/finance-pending-inventory-build/result.json`.
- Actual component, CSS and session-storage browser checks passed at 1280 and
  390 pixels: `.local/finance-pending-visual/result.json`. Fixed reconciliation
  destination, no private-value display, no horizontal overflow, explicit refresh
  and hidden-page clearing were checked. Phone image inspected.

These are discovery checks, not new authentication, save or retirement acceptance.
The strict reconciliation recovery implemented by a966ffd remains inside the
Accounting editor, now discoverable centrally. Other domain recovery semantics
are unchanged. Full financial original-operation integration/acceptance, complete
held-chain source/export/reimport/independent restore/profile adoption, remaining
V1 workflows and real-use release/activation gates remain. Registered143 and
production feature gates are unchanged. No publication or owner installation.

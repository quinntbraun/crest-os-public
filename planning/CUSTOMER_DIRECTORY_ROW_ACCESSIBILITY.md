# Customer row selection and accessible names

The first customer-usability update placed visible contact details inside a name-only labelled button. Hosted Chromium and WebKit caught two consequences: exact visible-name selection failed, and the visible contact text was absent from the accessible name. Both Chromium failures reproduce locally before correction with the original assertions and deadlines.

Restore the customer's native name button and sibling contact description. A scoped stretched-button hit area covers the complete row, preserving pointer selection over contact details without putting description text into the button label. The name and contact text stay unchanged; keyboard selection, retained directory focus/scroll, dirty drafts and privacy clearing keep their existing behavior. The160-fictional-customer test uses an actual pointer click at the contact text's observed coordinates to verify the row hit area.

The applicable release checks are the existing selected-record/inclusion and long-customer-directory journeys in both Chromium and WebKit, the160-fictional-customer import journey, accessibility checks, types/lint/unit/build and exact-source hosted acceptance. Failed earlier source evidence remains retained. Physical-phone acceptance and real-customer import are separate gates; this change does not establish production readiness.

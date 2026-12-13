# Workspace connection states — 2026-11-30

The shared workspace previously had no browser connection-loss notice. Field scheduling needs a clear distinction between an offline device, a returned network connection and the actual outcome of an interrupted save.

`WorkspaceConnection` now appears throughout the normal workspace frame, including sign-in. A device-reported offline state asks the user to keep the screen open and check an interrupted save before retrying. A later online event shows a dismissible reminder that connectivity does not confirm a save. The initial online state is silent; initial offline mount is detected. Online/offline, visible-page return and pageshow reconcile the browser hint. Event listeners are removed on unmount.

This component does not determine server health, authentication or committed outcomes. It makes no requests and does not disable forms, retry commands, reload/navigate, erase inputs or store private data. Existing interrupted-save reconciliation and authentication clearing remain authoritative. There is no offline booking or synchronization queue. The banner uses normal document flow, a polite atomic status region and existing workspace colors; it takes no focus on connection changes and adds no animation.

## Evidence

- Affected source/test lint, syntax and optimized Next/server build including TypeScript pass. Source identity `8a70653d2597131647b8553d2fd1763bd52953908ee0c5298dcbcc6b2797ad66` matches the built server.
- `tests/integration/workspace-connection-browser.test.mjs` passes 1/1, 2173.503 ms case / 3126.364 ms total. Actual component and styles run in installed Chrome with real browser offline/online changes; the unsaved textarea is a synthetic harness, not a production editor. It verifies initial silence, initial offline mount, repeated disconnect/reconnect after dismissal, unchanged input/focus, unchanged document marker and zero additional requests through the transitions.
- Widths 360/390/430/1440 have no horizontal overflow. Inspected offline screenshots at 360 and 1440 are `.local/workspace-connection-24289d50-ab96-4d6d-a293-acc42896fd54/offline-360.png` and `offline-1440.png`; bounded result metadata is in the same directory's `result.json`.

S06 gains a concrete shared offline/returned state, but remains partial: this does not prove every workflow's eight-state matrix, genuine pending save/provider behavior, full integrated release or physical iPhone behavior. No accepted SQL/migration, production policy, installed release, credentials or live records changed. Release remains blocked; real use is not ready; spending is $0.

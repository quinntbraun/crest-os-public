# Fresh home-screen and connection check

The clean production build from deliveryc0712f41, tree02143aa802fb2908b2323861786969117dbac7a6 (matching publicd52ae98e), passes a fresh actual Chromium156.0.8078.4 check on a temporary loopback origin. This checks the built application and served assets, not a mock manifest or a deployed public image. The server/browser close afterward.

- Linked manifest has the correct content type, scheduling start URL and standalone mode; Chromium's manifest and installability error lists are empty.
- Dedicated Apple180 and browser192 links and192/512 manifest icons are served with the exact retained hashes/bytes. Every image decodes at its declared dimensions. Original approved Crest artwork remains unchanged.
- Both shipped IBM Plex Sans faces are loaded on the phone-width sign-in view.
- Actual offline and reconnect events show the corresponding accessible connection notice. Dismiss works. Reconnecting submits zero POSTs; it does not claim an interrupted save succeeded.
- No service worker or Cache Storage entries exist. The application does not turn private workspace records into an offline cache.

Evidence: delivery .local/home-screen-d52-20261207.log, .local/home-screen-d52-20261207-proof.json and .local/home-screen-d52-20261207-sign-in-390.png. The existing PWA_HOME_SCREEN_ICONS.md records artwork provenance, original qualification and primary documentation. No implementation changes were needed for this fresh check.

Still required: exact accepted hosted origin, actual owner authentication/password recovery and physical iPhone home-screen installation, session persistence and interrupted-session/download acceptance. Loopback Chromium is not physical iOS acceptance. No application was installed, production enabled, customer imported or paid service activated.

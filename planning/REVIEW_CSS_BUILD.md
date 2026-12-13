# Review CSS build correction

The temporary sample workspace imported a real component CSS module, but its direct Rolldown1.2.14 build rejects CSS bundling. The common build hook consequently failed all30review cases before their assertions could run. This failure was reproduced locally.

The correction reuses already-installed Vite8.3.4(MIT), with no dependency or lockfile change. Library mode emits the browser IIFE and a separate component stylesheet. The sample server combines that generated stylesheet with its existing global/review CSS, preserving scoped class names and the existing restrictive CSP rather than injecting inline styles. Public-directory copying and automatic configuration discovery stay disabled. The2MiBJavaScript bound and private-module checks remain, and generated styles must fit the existing256KiBasset-refresh limit.

The new regression checks compiled payment selectors, matching JavaScript classes, retained interaction styles and the atomically saved asset pair. All30existingreview cases plus that regression and both Chromium/WebKit accessibility/long-content journeys pass together:33tests,0failures,0cancelled. The stylesheet regression is an additional required CI command; all previous commands remain. This is local evidence, not hosted acceptance or production activation. Existing source/migrations, authentication, financial controls and real business records are unchanged.

Official API references: [Vite library mode](https://vite.dev/guide/build.html#library-mode) and [JavaScript build API](https://vite.dev/guide/api-javascript.html#build).

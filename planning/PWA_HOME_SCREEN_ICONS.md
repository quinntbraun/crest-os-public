# Home-screen icon preparation

2026-12-03. Narrow installation/brand-asset correction based on the existing Crest logo and design system. No screen redesign, navigation change, authentication change or offline cache.

The current checkout has no `DESIGN.md`. The existing `planning/CREST_DESIGN_SYSTEM.md`, global styles and approved brand artwork supply the incumbent visual truth for this limited work; no replacement design system, speculative visual world or canonical product rewrite is introduced.

## Implemented

The manifest previously declared only the original 1254-pixel logo. It now declares explicit opaque 192- and 512-pixel PNG icons, and layout metadata links a dedicated 180-pixel Apple home-screen icon. Application ID, name, scheduling start URL, scope, standalone display, colors and existing Apple compatibility metadata stay unchanged. This addresses standard icon representations; it is not a claim that the older larger Apple icon could never be installed.

The original owner-supplied artwork remains byte-identical, SHA-256 `fd5b043318a7b3be61f8f49c338a4821b32200a2951db5bf8483a571edef8b8b`. `scripts/build-app-icons.mjs` uses the already-installed Sharp 0.35.5 dependency to resize the entire image without cropping or replacing artwork. It retains no source EXIF data. No image-generation service, new package or runtime image conversion is added. Sharp's existing Apache-2.0 dependency license remains applicable.

Generated assets:

| PNG | Bytes | SHA-256 |
|---|---:|---|
| 180×180 Apple | 24,440 | fc922cf8f51210d4b30c8c743de060fa1b993088665527260c75e71a8c56c5df |
| 192×192 app/browser | 27,032 | 84db66e8f072400e1248acadef9ac1d64719246fd27c01120e2e10693a9b97bd |
| 512×512 app | 166,984 | 738fe2700353b33d055f381a73d2804e6029c6aaa82b299b6880f95b14904948 |

The original is 1,024,117 bytes. The dedicated assets reduce icon transfer sizes without altering the page's existing logo or visual identity.

## Executed verification

- Red-before regression: two missing-size/asset failures, one original-logo preservation pass. Final three unit cases pass, checking the manifest contract, actual decoded PNG dimensions/opacity, absence of source EXIF and original artwork hash.
- Affected lint and whitespace checks pass.
- Actual Next.js production build and compiled server build pass. Built application input identity: `6aba65a84f79d5433d33f938c7eb5c83992e2c73d6f962951070cb7e5113979c`; schema172 registry is unchanged.
- Fresh Chromium 156.0.8078.4 on the actual production build verifies linked manifest content type, 192/512 declarations, Apple180/browser192 HTML links, every served icon's exact bytes and browser image decoding. Chrome's manifest and installability error lists are both empty on the loopback test origin.
- The rendered phone-width page was inspected after fonts loaded. Both actual IBM Plex Sans faces are loaded. The icon artwork was also inspected at its shipped small sizes.

Private evidence: `.local/pwa-icons-red.log`, `.local/pwa-icons-green.log`, `.local/app-icons-build-proof.json`, `.local/pwa-icon-production-build.log`, `.local/pwa-icons-browser-proof.json`, `.local/pwa-icons-browser-final.log` and `.local/pwa-icons-sign-in-390.png`. The local browser server closes after verification.

## Sources and remaining gates

- [Chrome's current install-promotion criteria](https://web.dev/articles/install-criteria) explicitly list 192- and 512-pixel icons. Manual installation can still be available outside those promotion criteria.
- [Web app manifest guidance](https://web.dev/learn/pwa/web-app-manifest) documents linked manifests, browser inspection and the need to test iOS installation directly.
- [Apple's Web Clip configuration reference](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html) documents the explicit 180-pixel Apple touch icon and fallback to larger icons. It is archived documentation; current physical-device behavior remains a required check.
- Sharp's [resize](https://sharp.pixelplumbing.com/api-resize/) and [flatten](https://sharp.pixelplumbing.com/api-operation/#flatten) APIs describe the mechanical asset generation used here.

No app was installed, no production TLS origin was deployed, and no physical iPhone test was performed by this loopback check. Fresh exact-source hosted acceptance and owner installation/sign-in on the actual hosted app remain required. The currently tested published source has a different application input identity; its acceptance is not transferred to this icon candidate.

Full V1, remaining accounting/customer attribution/Calendar workflows, qualified storage/email/recovery and owner acceptance remain on the plan. Real customer import is 0/160, production is not ready, and new spend is $0. Rough V1 coding completion remains about 75%, low confidence; repository and live evidence are sufficient to continue.

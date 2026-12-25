# Firefox Add-ons (AMO) Submission Checklist — GasZero Rescue `v0.1.0`

Publishing on Mozilla Add-ons (`addons.mozilla.org`) is **100% free** — no developer registration fee, no credit card, and no SMS required.

## 1. Pre-Flight Verification (1 minute)
Run all checks locally to generate a clean, reproducible package:
```bash
npm run icons
npm run build
npm test
```
Confirm:
- `dist/gaszero-rescue-firefox.zip` exists and passes all tests in `tests/extension.test.mjs`.
- `manifest.json` declares `permissions: ["storage"]` ONLY and `host_permissions: ["https://gaszero-rescue.hype-support.workers.dev/*"]` ONLY.
- `browser_specific_settings.gecko.id` is `gaszero-rescue@hype-support.dev` and `data_collection_permissions.required` is `["none"]`.
- No build minification or external CDN dependencies exist (so no separate source-code archive is required by AMO reviewers).

## 2. Upload to Mozilla Add-on Developer Hub (3 minutes)
1. Sign in to [Mozilla Add-on Developer Hub](https://addons.mozilla.org/developers/) with a Firefox Account.
2. Click **Submit a New Add-on** -> choose **On this site** (public AMO listing).
3. Upload `dist/gaszero-rescue-firefox.zip`.
4. Wait ~15 seconds for Mozilla's automated linter (`addons-linter`). It should report **0 errors and 0 warnings** (no `innerHTML`, minimal permissions, valid POSIX zip paths, MV3 `data_collection_permissions`).
5. When asked **"Do you need to submit source code?"**, select **No** (all JS/HTML/CSS is clean, human-readable, unminified vanilla source).

## 3. Store Listing Metadata (1 minute)
- **Name**: `GasZero Rescue — 0-Gas & Polymarket USDC.e Checker`
- **Summary**: `Check any EVM wallet for stranded $0 gas & legacy Polygon USDC.e, with 1-click links to gasless CoW/LI.FI/KyberSwap rescues.`
- **Categories**: `Privacy & Security` / `Other` (or `Shopping` / `Web Development` depending on current AMO list)
- **License**: `MIT License`
- **Homepage**: `https://gaszero-rescue.hype-support.workers.dev/`
- **Support Site**: `https://github.com/jimmyhype/gaszero-rescue-extension`
- **Support Email**: `jimmywosupport@proton.me`
- **Privacy Policy**: Paste contents of `PRIVACY.md`
- **Notes for Reviewers** (recommended):
  > Read-only EVM wallet diagnostic popup calling `GET https://gaszero-rescue.hype-support.workers.dev/api/scan?address=0x...`. Uses `storage.local` solely to remember the user's last pasted public address (with a Clear button). Never injects scripts or accesses private keys. Try the built-in "Try Sample Wallet" button to test immediately without an EVM wallet. Transparent fee disclosure is permanently displayed in the popup footer.

## 4. Submit & Monitor
Click **Submit Version**. Standard AMO automated/human review typically approves clean zero-content-script MV3 extensions within minutes to 48 hours.

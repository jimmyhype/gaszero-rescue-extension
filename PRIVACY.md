# Privacy Policy — GasZero Rescue Firefox Extension

**Effective Date:** 2026-01-01  
**Publisher:** Hype Support (`jimmywosupport@proton.me`)  
**Extension ID:** `gaszero-rescue@hype-support.dev`  
**Version:** `0.1.0`

## Summary
- **Data collected:** None (`data_collection_permissions.required: ["none"]`).
- **Tracking / analytics / telemetry:** None.
- **Private keys / seed phrases / wallet injection:** Never accessed. This extension does not inject scripts into any webpage and cannot sign transactions.

## What the Extension Does
1. When you manually paste an EVM wallet address (`0x...`) into the popup and click **Scan**, the extension sends a single read-only HTTPS `GET` request to:
   `https://gaszero-rescue.hype-support.workers.dev/api/scan?address=0x...`
2. The extension stores only your last-entered public EVM address locally in Firefox's `storage.local` so you don't have to re-paste it next time you open the popup. Clicking **Clear** immediately removes it from local storage.
3. No browsing history, cookies, tabs, IP profiles, or personal identifiers are collected, stored, or shared with third parties.

## Optional Web App Rescues & Fee Transparency
If you choose to click one of the 1-click rescue links inside the popup, Firefox opens `https://gaszero-rescue.hype-support.workers.dev/` in a new tab. Scanning is always 100% free. Optional on-chain rescues initiated on the web app route exclusively through audited CoW Protocol, LI.FI, KyberSwap, and Velora contracts and include a transparent `0.35%–0.50%` protocol integrator fee disclosed before signing.

## Contact
Questions or privacy requests: `jimmywosupport@proton.me`.

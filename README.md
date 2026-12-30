# GasZero Rescue — Firefox MV3 Companion Extension (`v0.1.1`)

Open-source (MIT) Firefox Manifest V3 popup extension for **[GasZero Rescue](https://gaszero-rescue.hype-support.workers.dev/)**.

- **Install live on Mozilla Add-ons (AMO #3184962):** https://addons.mozilla.org/addon/gaszero-rescue/

Quickly inspect any EVM wallet address (`0x...`) across **Polygon, Base, Arbitrum, Optimism, and Ethereum** for:
- **Stranded `$0` native gas traps** (e.g., USDC on Polygon with `0 POL`, or USDC on Base with `0 ETH`)
- **Polymarket legacy `USDC.e` vs Native Polygon `USDC` splits**
- **1-click deep links** into GasZero Rescue's gasless CoW EIP-2612, LI.FI Cross-Chain Gas Refuel, and KyberSwap/Velora Instant Unsticker rails.

## Security & Minimal Permissions
- `permissions`: `["storage"]` **ONLY** (persists your last-scanned public `0x` address locally; click **Clear** anytime to erase it).
- `host_permissions`: `["https://gaszero-rescue.hype-support.workers.dev/*"]` **ONLY**.
- Zero content scripts, zero webpage injection, zero wallet private key access, zero `innerHTML`, zero third-party bundles, and zero tracking (`data_collection_permissions.required: ["none"]`).

## Transparent Fee Disclosure (Mozilla "No Surprises")
Wallet scanning is **100% free with zero tracking**. Optional on-chain rescues launched on `gaszero-rescue.hype-support.workers.dev` include a transparent `0.35%–0.50%` protocol integrator fee paid on-chain through audited CoW (`0x9008D19f58AAbD9eD0D60971565AA8510560ab41`), LI.FI (`0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE`), KyberSwap (`0x6131B5fae19EA4f9D964eAc0408E4408b66337b5`), or Velora (`0x6a000f20005980200259b80c5102003040001068`) contracts. Exact-amount approvals only.

## Build & Verify Locally (Node >= 20, Zero External Dependencies)

```bash
npm run icons   # Regenerate crisp 48px, 96px, 128px PNG icons
npm run build   # Package dist/gaszero-rescue-firefox.zip (POSIX forward-slash paths)
npm test        # Run automated MV3, security hygiene, PNG & ZIP test suite
```

## Load Temporarily in Firefox
1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…** and select `manifest.json` (or `dist/gaszero-rescue-firefox.zip`).

## Mozilla AMO Listing
Approved and live on Mozilla Add-ons (`Addon#3184962`, `v0.1.1`): https://addons.mozilla.org/addon/gaszero-rescue/

See [AMO_SUBMISSION_CHECKLIST.md](./AMO_SUBMISSION_CHECKLIST.md) for the historical submission checklist & field notes.

## License
MIT © 2026 Hype Support (`jimmywosupport@proton.me`)

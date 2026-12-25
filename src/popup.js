// GasZero Rescue Firefox MV3 Popup Script
// Strict AMO hygiene: zero external bundles, zero dynamic HTML injection, read-only scan only.

"use strict";

const API_ORIGIN = "https://gaszero-rescue.hype-support.workers.dev";
const SAMPLE_ADDRESS = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
const STORAGE_KEY = "gaszero_last_address";

const extApi = typeof browser !== "undefined" ? browser : typeof chrome !== "undefined" ? chrome : null;

function isValidEvmAddress(addr) {
  return typeof addr === "string" && /^0x[0-9a-fA-F]{40}$/.test(addr.trim());
}

function formatUsd(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: num > 0 && num < 0.01 ? 4 : 2,
  }).format(num);
}

function clearElement(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function saveAddress(address) {
  if (!extApi || !extApi.storage || !extApi.storage.local) return Promise.resolve();
  try {
    const result = extApi.storage.local.set({ [STORAGE_KEY]: address });
    if (result && typeof result.then === "function") return result;
    return Promise.resolve();
  } catch {
    return Promise.resolve();
  }
}

function loadSavedAddress() {
  if (!extApi || !extApi.storage || !extApi.storage.local) return Promise.resolve("");
  return new Promise((resolve) => {
    try {
      const maybePromise = extApi.storage.local.get(STORAGE_KEY, (items) => {
        resolve(items && typeof items[STORAGE_KEY] === "string" ? items[STORAGE_KEY] : "");
      });
      if (maybePromise && typeof maybePromise.then === "function") {
        maybePromise
          .then((items) => {
            resolve(items && typeof items[STORAGE_KEY] === "string" ? items[STORAGE_KEY] : "");
          })
          .catch(() => resolve(""));
      }
    } catch {
      resolve("");
    }
  });
}

function clearSavedAddress() {
  if (!extApi || !extApi.storage || !extApi.storage.local) return Promise.resolve();
  try {
    const result = extApi.storage.local.remove(STORAGE_KEY);
    if (result && typeof result.then === "function") return result;
    return Promise.resolve();
  } catch {
    return Promise.resolve();
  }
}

function setRescueLinks(address) {
  const encoded = encodeURIComponent(address);
  document.getElementById("linkCow").href = `${API_ORIGIN}/?scan=${encoded}&tab=cow`;
  document.getElementById("linkLifi").href = `${API_ORIGIN}/?scan=${encoded}&tab=lifi`;
  document.getElementById("linkSwap").href = `${API_ORIGIN}/?scan=${encoded}&tab=swap`;
}

function renderResults(data) {
  const summary = data && data.summary ? data.summary : {};
  const chains = Array.isArray(data && data.chains) ? data.chains : [];

  document.getElementById("totalUsd").textContent = formatUsd(summary.totalTrackedUsd || 0);

  const stranded = Number(summary.strandedChainsCount || 0);
  const strandedEl = document.getElementById("strandedCount");
  strandedEl.textContent = `${stranded} / ${chains.length || 5}`;
  strandedEl.style.color = stranded > 0 ? "#fca5a5" : "#10b981";

  const alertEl = document.getElementById("usdceAlert");
  const usdceUsd = Number(summary.polymarketUsdceUsd || 0);
  const nativeUsdcUsd = Number(summary.polymarketNativeUsdcUsd || 0);
  if (summary.hasPolymarketUsdceSplit || usdceUsd > 0) {
    alertEl.textContent =
      `Polymarket Split Alert: ${formatUsd(usdceUsd)} Legacy USDC.e vs ${formatUsd(nativeUsdcUsd)} Native USDC on Polygon.`;
    alertEl.classList.remove("hidden");
  } else {
    alertEl.classList.add("hidden");
  }

  const listEl = document.getElementById("chainsList");
  clearElement(listEl);

  for (const ch of chains) {
    const statusRaw = String(ch.gasStatus || "empty").toLowerCase();
    const isStranded = statusRaw.includes("stranded") || statusRaw.includes("zero");
    const isLow = !isStranded && statusRaw.includes("low");
    const isEmpty = !isStranded && !isLow && statusRaw === "empty";

    const item = createEl(
      "div",
      `chain-item${isStranded ? " stranded" : isLow ? " low" : ""}`
    );

    const left = createEl("div", "chain-left");
    const chainName = ch.name || ch.slug || `Chain ${ch.chainId || ""}`;
    left.appendChild(createEl("div", "chain-title", chainName));

    const nativeSym = (ch.native && ch.native.symbol) || ch.nativeSymbol || "ETH";
    const nativeBal = (ch.native && ch.native.formattedBalance) || "0";
    const nativeUsd = (ch.native && ch.native.usdValue) || 0;
    const tokenUsd = Number(ch.totalTokenUsd || 0);

    left.appendChild(
      createEl(
        "div",
        "chain-sub mono",
        `Gas: ${nativeBal} ${nativeSym} (${formatUsd(nativeUsd)}) • Tokens: ${formatUsd(tokenUsd)}`
      )
    );

    const pillClass = isStranded
      ? "pill pill-red"
      : isLow
      ? "pill pill-amber"
      : isEmpty
      ? "pill pill-muted"
      : "pill pill-emerald";
    const pillText = isStranded
      ? "STRANDED $0"
      : isLow
      ? "LOW GAS"
      : isEmpty
      ? "EMPTY"
      : "HEALTHY";

    item.appendChild(left);
    item.appendChild(createEl("span", pillClass, pillText));
    listEl.appendChild(item);
  }

  setRescueLinks(data.address);
  document.getElementById("resultsSection").classList.remove("hidden");
}

async function runScan(address) {
  const clean = String(address || "").trim();
  const statusBox = document.getElementById("statusBox");
  const errorBox = document.getElementById("errorBox");
  const resultsEl = document.getElementById("resultsSection");
  const scanBtn = document.getElementById("scanBtn");

  errorBox.classList.add("hidden");
  if (!isValidEvmAddress(clean)) {
    errorBox.textContent = "Enter a valid 42-character EVM address starting with 0x.";
    errorBox.classList.remove("hidden");
    return;
  }

  document.getElementById("addressInput").value = clean;
  await saveAddress(clean);

  scanBtn.disabled = true;
  scanBtn.textContent = "...";
  statusBox.textContent = "Scanning Polygon, Base, Arbitrum, Optimism & Ethereum...";
  statusBox.classList.remove("hidden");
  resultsEl.classList.add("hidden");

  try {
    const res = await fetch(`${API_ORIGIN}/api/scan?address=${encodeURIComponent(clean)}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    const data = await res.json();
    if (!res.ok || !data || data.ok === false) {
      throw new Error((data && data.error) || `Scan failed (HTTP ${res.status})`);
    }
    statusBox.classList.add("hidden");
    renderResults(data);
  } catch (err) {
    statusBox.classList.add("hidden");
    errorBox.textContent = (err && err.message) || "Unable to reach GasZero Rescue scanner API.";
    errorBox.classList.remove("hidden");
  } finally {
    scanBtn.disabled = false;
    scanBtn.textContent = "Scan";
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("scanForm");
  const input = document.getElementById("addressInput");
  const sampleBtn = document.getElementById("sampleBtn");
  const clearBtn = document.getElementById("clearBtn");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    runScan(input.value);
  });

  sampleBtn.addEventListener("click", () => {
    runScan(SAMPLE_ADDRESS);
  });

  clearBtn.addEventListener("click", async () => {
    input.value = "";
    await clearSavedAddress();
    document.getElementById("resultsSection").classList.add("hidden");
    document.getElementById("errorBox").classList.add("hidden");
    document.getElementById("statusBox").classList.add("hidden");
  });

  const saved = await loadSavedAddress();
  if (isValidEvmAddress(saved)) {
    input.value = saved;
    runScan(saved);
  }
});

/**
 * Number formatting — implements the number-formatting spec v1.0.
 *
 * Fleet money is bigint micro-USDC (1_000_000n = $1.00) per the AGENT spec's
 * determinism rule (no IEEE-754 for money). Rounding happens in bigint
 * (half away from zero); the float conversion below is display-only and
 * happens after precision is already capped.
 */

export type UsdcContext = "compact" | "detailed";
export type SignContext = "pnl" | "absolute";

/**
 * Round |micros| half away from zero to `dp` decimal places, in integer units
 * of 10^-dp dollars (e.g. dp=2 → cents, dp=4 → $0.0001 units).
 */
function roundHalfAwayFromZeroToUnits(micros: bigint, dp: 2 | 4): bigint {
  const divisor = 10n ** BigInt(6 - dp);
  const half = divisor / 2n;
  const abs = micros < 0n ? -micros : micros;
  const units = (abs + half) / divisor;
  return micros < 0n ? -units : units;
}

const TINY_MARKER: Record<2 | 4, string> = { 2: "<$0.01", 4: "<$0.0001" };

function abbreviateCents(cents: number): string {
  // Display-only abbreviation on an already-rounded integer (cents).
  const abs = Math.abs(cents);
  const sign = cents < 0 ? "-" : "";
  const fmt1 = (n: number) => {
    const s = (Math.round(n * 10) / 10).toFixed(1);
    return s.endsWith(".0") ? s.slice(0, -2) : s;
  };
  if (abs >= 1e11) return `${sign}$${fmt1(abs / 1e11)}B`;
  if (abs >= 1e8) return `${sign}$${fmt1(abs / 1e8)}M`;
  if (abs >= 1e5) return `${sign}$${fmt1(abs / 1e5)}K`;
  const dollars = Math.abs(cents) / 100;
  return `${sign}$${dollars.toFixed(2)}`;
}

/**
 * Format a micro-USDC amount.
 * - pnl context: always signed (`+`/`-`), never for zero.
 * - absolute context: `-` only for negatives.
 * - compact: abbreviates >= $1K as K/M/B; detailed: full value with commas.
 * - dp: decimal places (2 default; the spec's KPI bar uses 4).
 */
export function formatUsdc(
  micros: bigint | null | undefined,
  opts: { context?: UsdcContext; sign?: SignContext; dp?: 2 | 4 } = {},
): string {
  const { context = "detailed", sign = "absolute", dp = 2 } = opts;
  if (micros === null || micros === undefined) return "--";

  const units = roundHalfAwayFromZeroToUnits(micros, dp); // signed integer, 10^-dp dollar units
  const isNegative = units < 0n;
  const absUnits = isNegative ? -units : units;
  const unitScale = 10n ** BigInt(dp); // units per dollar

  if (absUnits === 0n) {
    if (micros === 0n) return "$0.00"; // signed zero forbidden, exact zero shows type zero
    // Rounds to zero at this dp but isn't: tiny marker
    const marker = TINY_MARKER[dp];
    return isNegative ? `-${marker}` : sign === "pnl" ? `+${marker}` : marker;
  }

  const prefix = isNegative ? "-" : sign === "pnl" ? "+" : "";

  if (context === "compact" && dp === 2) {
    const nCents = Number(absUnits);
    return `${prefix}${abbreviateCents(nCents)}`;
  }

  const dollars = absUnits / unitScale;
  const frac = absUnits % unitScale;
  const whole = dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${prefix}$${whole}.${frac.toString().padStart(dp, "0")}`;
}

/** Unsigned USDC amount (balances, prices, caps). */
export function formatUsdcAbsolute(
  micros: bigint | null | undefined,
  context: UsdcContext = "detailed",
  dp: 2 | 4 = 2,
): string {
  return formatUsdc(micros, { context, sign: "absolute", dp });
}

/** Signed USDC delta (P&L, revenue vs cost). */
export function formatUsdcSigned(
  micros: bigint | null | undefined,
  context: UsdcContext = "detailed",
  dp: 2 | 4 = 2,
): string {
  return formatUsdc(micros, { context, sign: "pnl", dp });
}

/**
 * Format margin/percent given basis points (1% = 100 bps).
 * P&L margins are signed; `sign: false` renders magnitude only.
 */
export function formatPercent(
  bps: bigint | number | null | undefined,
  opts: { signed?: boolean } = {},
): string {
  const { signed = true } = opts;
  if (bps === null || bps === undefined) return "--";
  const v = typeof bps === "bigint" ? bps : BigInt(Math.round(bps));
  const isNegative = v < 0n;
  const abs = isNegative ? -v : v;
  if (abs === 0n) return "0.00%";
  if (abs < 1n) return isNegative ? "-<0.01%" : signed ? "+<0.01%" : "<0.01%";

  let core: string;
  if (abs >= 100_000n) {
    // >= 1,000% : 0 decimals + separators
    const whole = abs / 100n; // percent units
    core = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  } else if (abs >= 10_000n) {
    // >= 100% : 1 decimal
    const tenths = (abs + 5n) / 10n; // hundredths of percent → tenths of percent
    core = `${tenths / 10n}.${(tenths % 10n).toString()}`;
  } else {
    // default 2 decimals — bps are exactly hundredths of a percent
    core = `${abs / 100n}.${(abs % 100n).toString().padStart(2, "0")}`;
  }
  const prefix = isNegative ? "-" : signed ? "+" : "";
  return `${prefix}${core}%`;
}

const SUBSCRIPT_DIGITS: Record<string, string> = {
  "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄",
  "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
};

function toSubscript(n: number): string {
  return String(n)
    .split("")
    .map((d) => SUBSCRIPT_DIGITS[d] ?? d)
    .join("");
}

/** Zero-subscript for prices like 0.00005835 → 0.0₄58. */
export function zeroSubscript(value: number, sigDigits: 2 | 4): string | null {
  if (!Number.isFinite(value) || value === 0 || Math.abs(value) >= 0.001) return null;
  const s = value.toExponential(8);
  const exp = Number(s.split("e")[1]);
  const leadingZeros = -exp - 1;
  if (leadingZeros < 3) return null;
  const digits = s.split("e")[0].replace("-", "").replace(".", "").slice(0, sigDigits);
  const sign = value < 0 ? "-" : "";
  return `${sign}0.0${toSubscript(leadingZeros)}${digits}`;
}

/**
 * Token price (e.g. HBAR oracle rate). Never abbreviates; zero-subscript
 * for sub-micro prices; sig-digit tiers per spec.
 */
export function formatTokenPrice(
  usd: number | null | undefined,
  context: UsdcContext = "compact",
): string {
  if (usd === null || usd === undefined || !Number.isFinite(usd)) return "--";
  const sig = context === "compact" ? 3 : 5;
  const sub = zeroSubscript(usd, context === "compact" ? 2 : 4);
  if (sub) return `$${sub}`;
  if (usd >= 1000) return `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (usd >= 100) {
    return context === "compact" ? `$${Math.round(usd)}` : `$${usd.toFixed(2)}`;
  }
  if (usd >= 1) {
    return context === "compact"
      ? `$${Number(usd.toPrecision(sig))}`
      : `$${usd.toFixed(3)}`;
  }
  // < $1, leading zeros < 3
  return context === "compact"
    ? `$${Number(usd.toPrecision(sig))}`
    : `$${Number(usd.toPrecision(sig))}`;
}

/** Mid-truncate an address/hash: `0x3f9a…c41d`. */
export function truncateMid(value: string, head = 6, tail = 4): string {
  if (!value) return "--";
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

const UTC_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  timeZone: "UTC",
});
const UTC_TIME = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

/** `Dec 05 · 14:02:11 UTC` */
export function formatUtc(unixSeconds: number | null | undefined): string {
  if (unixSeconds === null || unixSeconds === undefined || !Number.isFinite(unixSeconds)) return "--";
  const d = new Date(unixSeconds * 1000);
  return `${UTC_DATE.format(d)} · ${UTC_TIME.format(d)} UTC`;
}

/** Relative time for ledger feeds: `42s ago`. */
export function formatAgo(unixSeconds: number, nowSeconds: number): string {
  const delta = Math.max(0, nowSeconds - unixSeconds);
  if (delta < 60) return `${delta}s ago`;
  if (delta < 3600) return `${Math.floor(delta / 60)}m ago`;
  if (delta < 86400) return `${Math.floor(delta / 3600)}h ago`;
  return `${Math.floor(delta / 86400)}d ago`;
}

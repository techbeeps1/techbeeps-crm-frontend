/**
 * Authoritative Commercial Money Calculation Contract (EXEC-15)
 * Standardized arithmetic engine conforming strictly to Dutch statutory commercial invoicing & VAT rules.
 * 
 * Rules:
 * 1. Decimal half-up (half away from zero) cents rounding at approved boundaries (1.005 -> 1.01, -1.005 -> -1.01).
 * 2. Strict zero preservation: 0 is a valid quantity or price; never fall back to 1.
 * 3. Supports both 'exclusive' (Net base) and 'inclusive' (Gross base) VAT treatments.
 * 4. Multi-tier VAT support (21% standard, 9% reduced, 0% reverse/exempt).
 * 5. Proportional discount allocation across tax tiers.
 */
import { resolveTaxRate, resolveTaxCode } from './taxCatalog';

export interface CommercialItem {
  _id?: string;
  salesgroup?: string;
  description?: string;
  desc?: string;
  quantity?: number | string;
  price?: number | string;
  btw?: string | number;
  lineTotal?: number;
  [key: string]: any;
}

export interface CalculationInput {
  items?: CommercialItem[];
  vat?: string;
  vatType?: string;
  discount?: number | string;
  discountedPrice?: number | string;
}

export interface CommercialTotals {
  items: CommercialItem[];
  vat: 'inclusive' | 'exclusive';
  subTotal: number;
  discount: number;
  discountedPrice: number;
  btw: string;
  total: number;
  net: number;
  totalVat: number;
}

/**
 * Authoritative Netherlands / EU commercial rounding: Decimal Half-Up (half away from zero).
 * Eliminates IEEE-754 binary float drift (e.g. 1.005 -> 1.01, 100.005 -> 100.01, -1.005 -> -1.01).
 */
export function roundToCents(amount: number | string, decimals = 2): number {
  if (typeof amount === 'boolean') return 0;
  const num = Number(amount);
  if (!Number.isFinite(num) || num === 0) return 0;
  const d = Number.isInteger(decimals) && decimals >= 0 && decimals <= 6 ? decimals : 2;
  const sign = num < 0 ? -1 : 1;
  const clean = Number(Math.abs(num).toPrecision(14));
  if (!Number.isFinite(clean) || clean === 0) return 0;
  const str = clean.toString();
  let shifted: number;
  if (str.includes('e') || str.includes('E')) {
    const [mantissa, exp] = str.toLowerCase().split('e');
    shifted = Number(`${mantissa}e${Number(exp) + d}`);
  } else {
    shifted = Number(`${str}e${d}`);
  }
  const rounded = Math.round(shifted);
  const result = sign * Number(`${rounded}e-${d}`);
  return Object.is(result, -0) ? 0 : result;
}

export function formatFixedDecimals(amount: number | string, decimals = 2): string {
  const d = Number.isInteger(decimals) && decimals >= 0 && decimals <= 6 ? decimals : 2;
  return roundToCents(amount, d).toFixed(d);
}
export function parseRate(rate: any): number {
  return resolveTaxRate(rate);
}

export function calculateCommercialTotals(payload: CalculationInput = {}): CommercialTotals {
  const items = Array.isArray(payload.items) ? payload.items : [];
  const rawVat = String(payload.vat || payload.vatType || '').toLowerCase();
  const isInclusive = rawVat === 'inclusive';

  // 1. Calculate raw item amounts and subtotal
  let grossSubtotal = 0;
  const processedItems = items.map(item => {
    const isEnabled = item.enabled !== false && item.enabled !== 'false';
    const rawQty = item.quantity;
    const qty = (rawQty !== undefined && rawQty !== null && rawQty !== '') ? Number(rawQty) : 0;
    const rawPrice = item.price;
    const price = (rawPrice !== undefined && rawPrice !== null && rawPrice !== '') ? Number(rawPrice) : 0;
    const lineTotal = isEnabled ? roundToCents(qty * price) : 0;
    grossSubtotal += lineTotal;

    return {
      ...item,
      enabled: isEnabled,
      quantity: isNaN(qty) ? 0 : qty,
      price: isNaN(price) ? 0 : price,
      lineTotal,
      btw: item.btw !== undefined && item.btw !== null ? String(item.btw) : '21'
    };
  });

  grossSubtotal = roundToCents(grossSubtotal);

  // 2. Discount handling
  let discountPct = 0;
  if (payload.discount !== undefined && payload.discount !== null && payload.discount !== '') {
    discountPct = Number(payload.discount);
    if (isNaN(discountPct)) discountPct = 0;
  }

  let discountAmount = 0;
  if (discountPct > 0) {
    discountAmount = roundToCents(grossSubtotal * (discountPct / 100));
  } else if (payload.discountedPrice !== undefined && payload.discountedPrice !== null && Number(payload.discountedPrice) > 0) {
    discountAmount = roundToCents(Number(payload.discountedPrice));
    if (grossSubtotal > 0) {
      discountPct = roundToCents((discountAmount / grossSubtotal) * 100);
    }
  }

  // Cap discount at grossSubtotal
  if (discountAmount > grossSubtotal) {
    discountAmount = grossSubtotal;
  }

  const discountFactor = grossSubtotal > 0 ? (1 - (discountAmount / grossSubtotal)) : 1;

  // 3. Tax and Net calculation
  let totalNet = 0;
  let totalVat = 0;
  let totalPayable = 0;

  if (isInclusive) {
    // INCLUSIVE: Items already include VAT
    totalPayable = roundToCents(grossSubtotal - discountAmount);
    let sumNet = 0;
    processedItems.forEach(item => {
      const discountedGross = item.lineTotal * discountFactor;
      const vatRate = parseRate(item.btw);
      const itemNet = discountedGross / (1 + (vatRate / 100));
      sumNet += itemNet;
    });

    totalNet = roundToCents(sumNet);
    totalVat = roundToCents(totalPayable - totalNet);
  } else {
    // EXCLUSIVE: Items are Net, VAT is added on top
    const discountedBase = roundToCents(grossSubtotal - discountAmount);
    totalNet = discountedBase;

    let sumVat = 0;
    processedItems.forEach(item => {
      const discountedNet = item.lineTotal * discountFactor;
      const vatRate = parseRate(item.btw);
      const itemVat = discountedNet * (vatRate / 100);
      sumVat += itemVat;
    });

    totalVat = roundToCents(sumVat);
    totalPayable = roundToCents(totalNet + totalVat);
  }

  return {
    items: processedItems,
    vat: isInclusive ? 'inclusive' : 'exclusive',
    subTotal: grossSubtotal,
    discount: discountPct,
    discountedPrice: discountAmount,
    btw: formatFixedDecimals(totalVat, 2),
    total: totalPayable,
    net: totalNet,
    totalVat,
  };
}

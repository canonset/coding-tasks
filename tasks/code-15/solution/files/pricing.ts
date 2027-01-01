export interface Line {
  sku: string;
  unitCents: number;
  quantity: number;
  taxCode: string;
}

export type Discount = null | { kind: "percent"; value: string } | { kind: "fixed"; cents: number };

export interface Order {
  lines: Line[];
  /** Tax rates by tax code, as decimal strings such as "0.0825". A code that isn't here is tax-exempt. */
  taxRates: Record<string, string>;
  discount: Discount;
  pricesIncludeTax: boolean;
}

export interface PricedLine {
  sku: string;
  amountCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
}

export interface PricedOrder {
  lines: PricedLine[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  taxByRate: { rate: string; taxCents: number }[];
}

interface Ratio {
  num: bigint;
  den: bigint;
}

function decimal(text: string): Ratio {
  const [whole, fraction = ""] = text.split(".");
  return { num: BigInt(whole + fraction), den: 10n ** BigInt(fraction.length) };
}

/** num / den rounded to the nearest integer, halves up; num ≥ 0. */
function roundHalfUp(num: bigint, den: bigint): bigint {
  return (2n * num + den) / (2n * den);
}

export function priceOrder(order: Order): PricedOrder {
  const amounts = order.lines.map((line) => BigInt(line.unitCents) * BigInt(line.quantity));
  const discountable = order.lines.map((line, i) => !line.sku.startsWith("GIFT-") && amounts[i] > 0n);
  const base = amounts.reduce((sum, amount, i) => (discountable[i] ? sum + amount : sum), 0n);

  let discount = 0n;
  if (order.discount?.kind === "percent") {
    const percent = decimal(order.discount.value);
    discount = roundHalfUp(base * percent.num, 100n * percent.den);
  } else if (order.discount?.kind === "fixed") {
    const fixed = BigInt(order.discount.cents);
    discount = fixed < base ? fixed : base;
  }

  const shares = amounts.map(() => 0n);
  if (discount > 0n) {
    const remainders: { i: number; remainder: bigint }[] = [];
    let given = 0n;
    amounts.forEach((amount, i) => {
      if (!discountable[i]) return;
      shares[i] = (discount * amount) / base;
      given += shares[i];
      remainders.push({ i, remainder: (discount * amount) % base });
    });
    remainders.sort((a, b) => (a.remainder === b.remainder ? a.i - b.i : a.remainder > b.remainder ? -1 : 1));
    for (let k = 0n; k < discount - given; k++) shares[remainders[Number(k)].i] += 1n;
  }

  const byRate: { ratio: Ratio; rate: string; tax: bigint }[] = [];
  const lines = order.lines.map((line, i) => {
    const rate = order.taxRates[line.taxCode];
    const ratio = rate === undefined ? { num: 0n, den: 1n } : decimal(rate);
    const net = amounts[i] - shares[i];
    const tax = order.pricesIncludeTax ? roundHalfUp(net * ratio.num, ratio.den + ratio.num) : roundHalfUp(net * ratio.num, ratio.den);
    if (tax > 0n && rate !== undefined) {
      const group = byRate.find((g) => g.ratio.num * ratio.den === ratio.num * g.ratio.den);
      if (group) group.tax += tax;
      else byRate.push({ ratio, rate, tax });
    }
    return {
      sku: line.sku,
      amountCents: Number(amounts[i]),
      discountCents: Number(shares[i]),
      taxCents: Number(tax),
      totalCents: Number(order.pricesIncludeTax ? net : net + tax),
    };
  });

  byRate.sort((a, b) => (a.ratio.num * b.ratio.den > b.ratio.num * a.ratio.den ? -1 : 1));
  const sum = (key: "amountCents" | "discountCents" | "taxCents" | "totalCents") => lines.reduce((n, line) => n + line[key], 0);
  return {
    lines,
    subtotalCents: sum("amountCents"),
    discountCents: sum("discountCents"),
    taxCents: sum("taxCents"),
    totalCents: sum("totalCents"),
    taxByRate: byRate.map((g) => ({ rate: g.rate, taxCents: Number(g.tax) })),
  };
}

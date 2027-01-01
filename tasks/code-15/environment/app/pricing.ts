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

export function priceOrder(order: Order): PricedOrder {
  const lines = order.lines.map((line) => {
    const amountCents = line.unitCents * line.quantity;
    const rate = parseFloat(order.taxRates[line.taxCode] ?? "0");
    const taxCents = Math.round(amountCents * rate);
    return { sku: line.sku, amountCents, discountCents: 0, taxCents, totalCents: amountCents + taxCents };
  });
  const subtotalCents = lines.reduce((n, line) => n + line.amountCents, 0);
  const taxCents = lines.reduce((n, line) => n + line.taxCents, 0);
  let discountCents = 0;
  if (order.discount?.kind === "percent") discountCents = Math.round((subtotalCents * parseFloat(order.discount.value)) / 100);
  if (order.discount?.kind === "fixed") discountCents = order.discount.cents;
  const taxByRate: { rate: string; taxCents: number }[] = [];
  for (const [i, line] of order.lines.entries()) {
    const rate = order.taxRates[line.taxCode];
    if (!rate || !lines[i].taxCents) continue;
    const group = taxByRate.find((g) => g.rate === rate);
    if (group) group.taxCents += lines[i].taxCents;
    else taxByRate.push({ rate, taxCents: lines[i].taxCents });
  }
  return { lines, subtotalCents, discountCents, taxCents, totalCents: subtotalCents - discountCents + taxCents, taxByRate };
}

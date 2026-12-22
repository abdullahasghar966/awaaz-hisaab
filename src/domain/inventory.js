// Inventory: products, stock levels and stock movements. Sales and purchases that name an item go through here
// so that the ledger entry and the stock change are written in one database transaction.
import { withTransaction } from '../db/index.js';
import { canonicalItemKey } from '../nlp/lexicon.js';
import { fromPaisa, toPaisa } from '../utils/money.js';
import { normalizeText, titleCase } from '../utils/text.js';
import { nowIso } from '../utils/time.js';
import { convertQty, round3 } from '../utils/units.js';
import { DomainError } from './errors.js';

const SEL = `SELECT id, business_id, name, item_key, unit, stock_qty, sale_price_paisa, cost_price_paisa, low_stock_qty,
  created_at, updated_at FROM products`;

function mapProduct(r) {
  if (!r) return null;
  const stock = round3(Number(r.stock_qty));
  const low = r.low_stock_qty === null ? null : Number(r.low_stock_qty);
  return {
    id: Number(r.id),
    businessId: Number(r.business_id),
    name: r.name,
    itemKey: r.item_key,
    unit: r.unit,
    stock,
    salePrice: r.sale_price_paisa === null ? null : fromPaisa(Number(r.sale_price_paisa)),
    costPrice: r.cost_price_paisa === null ? null : fromPaisa(Number(r.cost_price_paisa)),
    lowStockQty: low,
    low: stock <= (low ?? 0),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function cleanName(name) {
  const s = String(name ?? '').trim();
  return /[A-Za-z]/.test(s) ? titleCase(s) : s;
}

export function createInventoryService(db, { clock, ledger }) {
  const q = {
    byKey: db.prepare(`${SEL} WHERE business_id = ? AND item_key = ?`),
    byId: db.prepare(`${SEL} WHERE business_id = ? AND id = ?`),
    list: db.prepare(`${SEL} WHERE business_id = ? ORDER BY name`),
    ins: db.prepare(
      `INSERT INTO products (business_id, name, item_key, unit, stock_qty, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
    ),
    setUnit: db.prepare('UPDATE products SET unit = ?, updated_at = ? WHERE id = ? AND business_id = ?'),
    setStock: db.prepare('UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ? AND business_id = ?'),
    setSale: db.prepare('UPDATE products SET sale_price_paisa = ?, updated_at = ? WHERE id = ? AND business_id = ?'),
    setCost: db.prepare('UPDATE products SET cost_price_paisa = ?, updated_at = ? WHERE id = ? AND business_id = ?'),
    insMove: db.prepare(
      `INSERT INTO stock_movements (business_id, product_id, transaction_id, delta, reason, balance_after, created_by,
         source_message_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    movesForTxn: db.prepare(
      "SELECT product_id, delta FROM stock_movements WHERE business_id = ? AND transaction_id = ? AND reason IN ('sale','purchase')",
    ),
    recentMoves: db.prepare(
      `SELECT m.id, p.name, p.unit, m.delta, m.reason, m.balance_after, m.transaction_id, m.created_at
       FROM stock_movements m JOIN products p ON p.id = m.product_id AND p.business_id = m.business_id
       WHERE m.business_id = ? ORDER BY m.id DESC LIMIT ?`,
    ),
  };

  const now = () => nowIso(clock.now());

  function find(businessId, item) {
    const key = canonicalItemKey(item);
    if (!key) return null;
    return mapProduct(q.byKey.get(businessId, key));
  }

  function findOrCreate(businessId, item, unit = null) {
    const key = canonicalItemKey(item);
    if (!key) throw new DomainError('ITEM_REQUIRED', 'Item name required');
    const existing = mapProduct(q.byKey.get(businessId, key));
    if (existing) {
      if (!existing.unit && unit) {
        q.setUnit.run(unit, now(), existing.id, businessId);
        return mapProduct(q.byId.get(businessId, existing.id));
      }
      return existing;
    }
    const t = now();
    const id = Number(q.ins.run(businessId, cleanName(item), key, unit ?? null, t, t).lastInsertRowid);
    return mapProduct(q.byId.get(businessId, id));
  }

  // Quantity in the product's unit, or a UNIT_MISMATCH error (e.g. "litre" of a product kept in "kg").
  function inProductUnit(product, qty, unit) {
    const converted = convertQty(qty, unit, product.unit);
    if (converted === null) {
      throw new DomainError('UNIT_MISMATCH', 'Unit does not match product', {
        item: product.name, unit, productUnit: product.unit,
      });
    }
    return converted;
  }

  function move(ctx, product, delta, reason, txnId = null) {
    const after = round3(product.stock + delta);
    q.setStock.run(after, now(), product.id, ctx.businessId);
    q.insMove.run(ctx.businessId, product.id, txnId, round3(delta), reason, after, ctx.userId ?? null,
      ctx.sourceMessageId ?? null, now());
    return mapProduct(q.byId.get(ctx.businessId, product.id));
  }

  function stockView(p, moved = null) {
    return {
      item: p.name, unit: p.unit, stock: p.stock, low: p.low, negative: p.stock < 0, moved,
    };
  }

  // Sale or purchase + stock change in one transaction. Without an item or quantity it is a plain ledger entry.
  function trade(kind, ctx, args) {
    return withTransaction(db, () => {
      const r = kind === 'sale' ? ledger.recordSale(ctx, args) : ledger.recordPurchase(ctx, args);
      if (!args.item) return { ...r, stock: null };
      // Without a quantity nothing moves; only report the stock of a product that already exists.
      if (!args.quantity) {
        const existing = find(ctx.businessId, args.item);
        return { ...r, stock: existing ? stockView(existing) : null };
      }
      const product = findOrCreate(ctx.businessId, args.item, args.unit ?? null);
      // Remember the per-unit price, so "5 kilo cheeni bechi" can be priced next time.
      {
        const qtyInUnit = inProductUnit(product, args.quantity, args.unit ?? null);
        if (qtyInUnit > 0) {
          const perUnit = toPaisa(r.amount / qtyInUnit);
          (kind === 'sale' ? q.setSale : q.setCost).run(perUnit, now(), product.id, ctx.businessId);
        }
        const delta = kind === 'sale' ? -qtyInUnit : qtyInUnit;
        const after = move(ctx, product, delta, kind, r.txnId);
        return { ...r, stock: stockView(after, Math.abs(delta)) };
      }
    });
  }

  const recordSale = (ctx, args) => trade('sale', ctx, args);
  const recordPurchase = (ctx, args) => trade('purchase', ctx, args);

  // mode: 'add' | 'remove' | 'set'. Owner-only stock changes that are not sales or purchases.
  function adjustStock(ctx, { item, quantity, unit = null, mode = 'add', salePrice = null }) {
    if (!(quantity >= 0)) throw new DomainError('INVALID_QUANTITY', 'Quantity required', { quantity });
    return withTransaction(db, () => {
      const product = findOrCreate(ctx.businessId, item, unit);
      const qty = inProductUnit(product, quantity, unit);
      let delta;
      if (mode === 'set') delta = qty - product.stock;
      else if (mode === 'remove') delta = -qty;
      else delta = qty;
      let after = move(ctx, product, delta, mode);
      if (salePrice) {
        q.setSale.run(toPaisa(salePrice), now(), product.id, ctx.businessId);
        after = mapProduct(q.byId.get(ctx.businessId, product.id));
      }
      return { ...stockView(after, Math.abs(delta)), mode, salePrice: after.salePrice };
    });
  }

  function setPrice(ctx, { item, price, unit = null, kind = 'sale' }) {
    return withTransaction(db, () => {
      const product = findOrCreate(ctx.businessId, item, unit);
      // Price given per another unit ("180 rupay kilo" for a product kept in maund) is converted.
      const perOne = convertQty(1, product.unit, unit);
      if (perOne === null) {
        throw new DomainError('UNIT_MISMATCH', 'Unit does not match product', { item: product.name, unit, productUnit: product.unit });
      }
      const perProductUnit = Math.round(price * perOne * 100) / 100;
      (kind === 'cost' ? q.setCost : q.setSale).run(toPaisa(perProductUnit), now(), product.id, ctx.businessId);
      const p = mapProduct(q.byId.get(ctx.businessId, product.id));
      return { item: p.name, unit: p.unit, price: kind === 'cost' ? p.costPrice : p.salePrice, kind };
    });
  }

  // Price per given unit for pricing a sale or purchase that has an item and quantity but no amount.
  function priceFor(businessId, item, kind = 'sale') {
    const p = find(businessId, item);
    if (!p) return null;
    const price = kind === 'sale' ? p.salePrice : p.costPrice;
    return price === null ? null : { price, unit: p.unit, product: p };
  }

  // Undo the caller's last ledger entry and put back any stock it moved.
  function undoLast(ctx) {
    return withTransaction(db, () => {
      const r = ledger.voidLastTransaction(ctx);
      for (const m of q.movesForTxn.all(ctx.businessId, r.txnId)) {
        const product = mapProduct(q.byId.get(ctx.businessId, Number(m.product_id)));
        if (product) move(ctx, product, -Number(m.delta), 'void', r.txnId);
      }
      return r;
    });
  }

  function list(businessId) {
    return q.list.all(businessId).map(mapProduct);
  }

  function names(businessId) {
    return q.list.all(businessId).map((r) => r.name);
  }

  function recentMovements(businessId, limit = 50) {
    return q.recentMoves.all(businessId, limit).map((r) => ({
      id: Number(r.id), item: r.name, unit: r.unit, delta: Number(r.delta), reason: r.reason,
      balanceAfter: Number(r.balance_after), txnId: r.transaction_id === null ? null : Number(r.transaction_id),
      createdAt: r.created_at,
    }));
  }

  return {
    find, findOrCreate, recordSale, recordPurchase, adjustStock, setPrice, priceFor, undoLast, list, names,
    recentMovements, normalize: normalizeText,
  };
}

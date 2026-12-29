"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatPaise } from "@/lib/money";

interface Item {
  id: number;
  name: string;
  pricePaise: number;
  stock: number;
  version: number;
}

interface DraftLine {
  key: number;
  itemId: string;
  quantity: string;
}

interface Shortage {
  itemId: number;
  itemName: string;
  requested: number;
  available: number;
}

interface SavedBillResponse {
  bill: {
    id: number;
    totalPaise: number;
    createdAt: string;
  };
  lines: Array<{
    id: number;
    itemId: number;
    itemName: string;
    unitPricePaise: number;
    quantity: number;
    lineTotalPaise: number;
  }>;
}

export default function NewBillPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [lines, setLines] = useState<DraftLine[]>([
    { key: 1, itemId: "", quantity: "1" },
  ]);
  const [nextKey, setNextKey] = useState(2);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [savedBill, setSavedBill] = useState<SavedBillResponse | null>(null);

  async function loadItems() {
    try {
      const response = await fetch("/api/items", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Failed to load items.");
        return;
      }
      setItems(data.items ?? []);
    } catch {
      setError("Network error while loading items.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadItems();
  }, []);

  const itemById = new Map(items.map((item) => [String(item.id), item]));
  const shortItemIds = new Set(shortages.map((s) => String(s.itemId)));

  const uniqueSelectedCount = new Set(
    lines.map((l) => l.itemId).filter((id) => id.length > 0)
  ).size;

  const totalUnits = lines.reduce((sum, line) => {
    const qty = Number(line.quantity);
    if (!line.itemId || !Number.isSafeInteger(qty) || qty <= 0) return sum;
    return sum + qty;
  }, 0);

  const estimatedTotalPaise = lines.reduce((sum, line) => {
    const item = itemById.get(line.itemId);
    const qty = Number(line.quantity);
    if (!item || !Number.isSafeInteger(qty) || qty <= 0) return sum;
    return sum + item.pricePaise * qty;
  }, 0);

  function addLine() {
    setLines((prev) => [...prev, { key: nextKey, itemId: "", quantity: "1" }]);
    setNextKey((k) => k + 1);
  }

  function removeLine(key: number) {
    setLines((prev) =>
      prev.length > 1 ? prev.filter((line) => line.key !== key) : prev
    );
  }

  function updateLine(key: number, field: "itemId" | "quantity", value: string) {
    setLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, [field]: value } : line))
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setShortages([]);
    setSavedBill(null);

    const payloadLines: Array<{ itemId: number; quantity: number }> = [];
    for (const line of lines) {
      const itemId = Number(line.itemId);
      const quantity = Number(line.quantity);
      if (!line.itemId || !Number.isSafeInteger(itemId) || itemId <= 0) {
        setError("Choose an item for every line.");
        return;
      }
      if (!line.quantity.trim() || !Number.isSafeInteger(quantity) || quantity <= 0) {
        setError("Quantity must be a whole number greater than zero.");
        return;
      }
      payloadLines.push({ itemId, quantity });
    }

    setSubmitting(true);
    try {
      // Only send itemId and quantity. Server always reads prices and computes totals.
      const response = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: payloadLines }),
      });
      const data = await response.json();

      if (!response.ok) {
        const nextShortages: Shortage[] = Array.isArray(data.shortages)
          ? data.shortages
          : [];
        setShortages(nextShortages);
        setError(
          nextShortages.length > 0
            ? "Not enough stock — bill rejected, nothing was changed."
            : (data.error ?? "Bill could not be saved.")
        );
        // Refresh stock counts while keeping everything the user typed.
        await loadItems();
        return;
      }

      setSavedBill(data as SavedBillResponse);
      setLines([{ key: nextKey, itemId: "", quantity: "1" }]);
      setNextKey((k) => k + 1);
      await loadItems();
    } catch {
      setError("Network error while saving bill.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>New Bill</h1>
          <p className="subtitle">
            Atomic single-transaction billing. If any line is short, nothing is
            deducted and your inputs stay.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <div>
            <strong>{error}</strong>
          </div>
          {shortages.length > 0 && (
            <ul>
              {shortages.map((s) => (
                <li key={s.itemId}>
                  <strong>{s.itemName}</strong>: requested {s.requested}, only{" "}
                  <strong>{s.available}</strong> available.
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {savedBill && (
        <div className="alert alert-success">
          <div>
            <strong>Bill #{savedBill.bill.id} saved.</strong> Total:{" "}
            <strong>{formatPaise(savedBill.bill.totalPaise)}</strong>
          </div>
          <ul>
            {savedBill.lines.map((line) => (
              <li key={line.id}>
                {line.itemName} — {line.quantity} ×{" "}
                {formatPaise(line.unitPricePaise)} ={" "}
                {formatPaise(line.lineTotalPaise)}
              </li>
            ))}
          </ul>
          <div className="actions-row" style={{ marginTop: 10 }}>
            <Link href="/" className="card-link">
              View Today&apos;s Summary →
            </Link>
          </div>
        </div>
      )}

      {loading ? (
        <section className="card">
          <p className="muted">Loading items...</p>
        </section>
      ) : items.length === 0 ? (
        <section className="card">
          <p className="muted">
            No items available. <Link href="/items">Add items first</Link>.
          </p>
        </section>
      ) : (
        <form onSubmit={handleSubmit} className="bill-grid">
          <section className="card" style={{ marginBottom: 0 }}>
            <h2 style={{ marginBottom: 14 }}>Bill Lines</h2>
            {lines.map((line) => {
              const selected = itemById.get(line.itemId);
              const qty = Number(line.quantity);
              const isShort = shortItemIds.has(line.itemId);
              const linePreview =
                selected && Number.isSafeInteger(qty) && qty > 0
                  ? formatPaise(selected.pricePaise * qty)
                  : "—";

              return (
                <div key={line.key} className="bill-line">
                  <select
                    aria-label="Item"
                    className={isShort ? "input-short" : ""}
                    value={line.itemId}
                    onChange={(e) =>
                      updateLine(line.key, "itemId", e.target.value)
                    }
                  >
                    <option value="">Select an item...</option>
                    {items.map((item) => (
                      <option key={item.id} value={String(item.id)}>
                        {item.name} — {formatPaise(item.pricePaise)} (stock:{" "}
                        {item.stock})
                      </option>
                    ))}
                  </select>

                  <input
                    aria-label="Quantity"
                    className={isShort ? "input-short" : ""}
                    type="number"
                    min="1"
                    step="1"
                    value={line.quantity}
                    onChange={(e) =>
                      updateLine(line.key, "quantity", e.target.value)
                    }
                  />

                  <span className="bill-line-subtotal">{linePreview}</span>

                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Remove line"
                    title="Remove line"
                    onClick={() => removeLine(line.key)}
                    disabled={lines.length === 1}
                  >
                    ×
                  </button>
                </div>
              );
            })}

            <div className="actions-row" style={{ marginTop: 14 }}>
              <button type="button" className="secondary" onClick={addLine}>
                + Add Line
              </button>
            </div>
          </section>

          <aside className="receipt-card">
            <h2>Counter Summary</h2>
            <p className="receipt-note">
              Server reads prices from the database and computes the final total
              on save.
            </p>

            <div className="receipt-row">
              <span>Lines</span>
              <strong>
                {lines.length} ({uniqueSelectedCount}{" "}
                {uniqueSelectedCount === 1 ? "item" : "items"})
              </strong>
            </div>

            <div className="receipt-row">
              <span>Total Units</span>
              <strong>{totalUnits}</strong>
            </div>

            <hr className="receipt-divider" />

            <div className="receipt-row">
              <span className="receipt-total-label">Estimated Total</span>
              <span className="receipt-total-value">
                {formatPaise(estimatedTotalPaise)}
              </span>
            </div>

            <button
              type="submit"
              className="accent receipt-submit"
              disabled={submitting}
            >
              {submitting ? "Saving..." : "Save Bill"}
            </button>
          </aside>
        </form>
      )}
    </div>
  );
}

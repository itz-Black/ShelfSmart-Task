"use client";

import { useEffect, useState } from "react";
import {
  formatPaise,
  paiseToInputString,
  parsePriceToPaise,
} from "@/lib/money";

interface Item {
  id: number;
  name: string;
  pricePaise: number;
  stock: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

interface EditDraft {
  id: number;
  name: string;
  price: string;
  stock: string;
  version: number;
}

export default function ItemsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newStock, setNewStock] = useState("");
  const [adding, setAdding] = useState(false);

  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [staleItem, setStaleItem] = useState<Item | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  async function loadItems() {
    setError(null);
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

  async function handleAddItem(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    let pricePaise: number;
    try {
      pricePaise = parsePriceToPaise(newPrice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid price.");
      return;
    }

    const stock = Number(newStock);
    if (!newStock.trim() || !Number.isSafeInteger(stock) || stock < 0) {
      setError("Stock must be a whole number zero or greater.");
      return;
    }

    setAdding(true);
    try {
      const response = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          pricePaise,
          stock,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Could not add item.");
        return;
      }

      setNewName("");
      setNewPrice("");
      setNewStock("");
      setNotice(`Added "${data.item.name}".`);
      await loadItems();
    } catch {
      setError("Network error while adding item.");
    } finally {
      setAdding(false);
    }
  }

  function startEdit(item: Item) {
    setEditError(null);
    setStaleItem(null);
    setNotice(null);
    setEditDraft({
      id: item.id,
      name: item.name,
      price: paiseToInputString(item.pricePaise),
      stock: String(item.stock),
      version: item.version,
    });
  }

  function cancelEdit() {
    setEditDraft(null);
    setEditError(null);
    setStaleItem(null);
  }

  async function handleSaveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editDraft) return;

    setEditError(null);
    setStaleItem(null);
    setNotice(null);

    let pricePaise: number;
    try {
      pricePaise = parsePriceToPaise(editDraft.price);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Invalid price.");
      return;
    }

    const stock = Number(editDraft.stock);
    if (!editDraft.stock.trim() || !Number.isSafeInteger(stock) || stock < 0) {
      setEditError("Stock must be a whole number zero or greater.");
      return;
    }

    setSavingEdit(true);
    try {
      const response = await fetch(`/api/items/${editDraft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editDraft.name,
          pricePaise,
          stock,
          version: editDraft.version,
        }),
      });
      const data = await response.json();

      if (response.status === 409 && data.current) {
        setEditError(data.error ?? "Item changed since you opened it.");
        setStaleItem(data.current as Item);
        setItems((prev) =>
          prev.map((item) =>
            item.id === data.current.id ? (data.current as Item) : item
          )
        );
        return;
      }

      if (!response.ok) {
        setEditError(data.error ?? "Could not update item.");
        return;
      }

      setNotice(`Updated "${data.item.name}".`);
      setEditDraft(null);
      await loadItems();
    } catch {
      setEditError("Network error while updating item.");
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Items Catalog</h1>
          <p className="subtitle">
            Add new products or edit prices and stock. Prices are stored as
            integer paise (₹1.00 = 100 paise).
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <section className="card">
        <h2>Add New Item</h2>
        <form onSubmit={handleAddItem} className="form-grid">
          <div>
            <label htmlFor="new-name">Item Name</label>
            <input
              id="new-name"
              type="text"
              placeholder="e.g. Assam Tea 250g"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="new-price">Price (₹)</label>
            <input
              id="new-price"
              type="text"
              inputMode="decimal"
              placeholder="e.g. 135.00"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="new-stock">Initial Stock</label>
            <input
              id="new-stock"
              type="number"
              min="0"
              step="1"
              placeholder="e.g. 10"
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="accent" disabled={adding}>
            {adding ? "Adding..." : "+ Add Item"}
          </button>
        </form>
      </section>

      {editDraft && (
        <section className={`card ${staleItem ? "conflict-card" : ""}`}>
          <div className="actions-row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <h2>Edit Item</h2>
            <span className="version-pill">Editing v{editDraft.version}</span>
          </div>

          {editError && (
            <div className={`alert ${staleItem ? "alert-warning" : "alert-error"}`}>
              <div>
                <strong>{staleItem ? "Conflict (409) — " : ""}{editError}</strong>
              </div>
              {staleItem && (
                <div className="actions-row" style={{ marginTop: 10 }}>
                  <span>
                    Latest in DB: <strong>{staleItem.name}</strong> ·{" "}
                    {formatPaise(staleItem.pricePaise)} · Stock{" "}
                    <strong>{staleItem.stock}</strong> (v{staleItem.version})
                  </span>
                  <button
                    type="button"
                    className="secondary small"
                    onClick={() => startEdit(staleItem)}
                  >
                    Load Latest Values
                  </button>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSaveEdit} className="form-grid">
            <div>
              <label htmlFor="edit-name">Name</label>
              <input
                id="edit-name"
                type="text"
                value={editDraft.name}
                onChange={(e) =>
                  setEditDraft({ ...editDraft, name: e.target.value })
                }
                required
              />
            </div>
            <div>
              <label htmlFor="edit-price">Price (₹)</label>
              <input
                id="edit-price"
                type="text"
                inputMode="decimal"
                value={editDraft.price}
                onChange={(e) =>
                  setEditDraft({ ...editDraft, price: e.target.value })
                }
                required
              />
            </div>
            <div>
              <label htmlFor="edit-stock">Stock</label>
              <input
                id="edit-stock"
                type="number"
                min="0"
                step="1"
                value={editDraft.stock}
                onChange={(e) =>
                  setEditDraft({ ...editDraft, stock: e.target.value })
                }
                required
              />
            </div>
            <div className="actions-row">
              <button type="submit" disabled={savingEdit}>
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
              <button type="button" className="secondary" onClick={cancelEdit}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="card card-flush">
        <div className="card-head">
          <h2>All Items</h2>
          <span className="muted">
            {items.length} {items.length === 1 ? "item" : "items"}
          </span>
        </div>

        {loading ? (
          <p className="muted" style={{ padding: "0 24px 24px" }}>
            Loading items...
          </p>
        ) : items.length === 0 ? (
          <p className="muted" style={{ padding: "0 24px 24px" }}>
            No items added yet.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th className="num">Version</th>
                  <th className="num">Price</th>
                  <th className="num">Stock</th>
                  <th className="num">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="cell-strong">{item.name}</td>
                    <td className="num">
                      <span className="version-pill">v{item.version}</span>
                    </td>
                    <td className="num">{formatPaise(item.pricePaise)}</td>
                    <td className={`num ${item.stock === 0 ? "stock-zero" : "cell-strong"}`}>
                      {item.stock}
                    </td>
                    <td className="num">
                      <button
                        type="button"
                        className="secondary small"
                        onClick={() => startEdit(item)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

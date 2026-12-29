import Link from "next/link";
import { getDb } from "@/lib/db";
import { listItems } from "@/lib/items";
import { formatPaise } from "@/lib/money";
import { getTodaySummary } from "@/lib/summary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function stockBadge(stock: number): { label: string; className: string } {
  if (stock === 0) return { label: "Out of stock", className: "badge badge-danger" };
  if (stock === 1) return { label: "Critical", className: "badge badge-danger" };
  if (stock <= 4) return { label: "Low stock", className: "badge badge-warn" };
  return { label: "In stock", className: "badge badge-success" };
}

export default function SummaryPage() {
  const db = getDb();
  const summary = getTodaySummary(db);
  const totalCatalogItems = listItems(db).length;
  const outOfStockCount = summary.lowestStockItems.filter((i) => i.stock === 0).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Today&apos;s Summary</h1>
          <p className="subtitle">
            Local date: <strong>{summary.date}</strong> · {summary.timeZone}
          </p>
        </div>
        <div className="actions-row">
          <Link href="/items" className="btn btn-secondary">
            Manage Items
          </Link>
          <Link href="/bills/new" className="btn btn-accent">
            + New Bill
          </Link>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Today&apos;s Sales</span>
            <span className="badge badge-success">
              {summary.billCount} {summary.billCount === 1 ? "bill" : "bills"}
            </span>
          </div>
          <div className="kpi-value">{formatPaise(summary.totalPaise)}</div>
          <div className="kpi-sub">Server-computed from stored bill prices</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Low-Stock Alerts</span>
            <span className={`badge ${outOfStockCount > 0 ? "badge-danger" : "badge-warn"}`}>
              {outOfStockCount} out
            </span>
          </div>
          <div className="kpi-value">
            {summary.lowestStockItems.length}{" "}
            {summary.lowestStockItems.length === 1 ? "item" : "items"}
          </div>
          <div className="kpi-sub">Sorted by stock ascending, then name</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Active Catalog</span>
            <span className="badge badge-info">Ready</span>
          </div>
          <div className="kpi-value">
            {totalCatalogItems} {totalCatalogItems === 1 ? "item" : "items"}
          </div>
          <div className="kpi-sub">Stale-edit protected via version column</div>
        </div>
      </section>

      <section className="card card-flush">
        <div className="card-head">
          <div>
            <h2>5 Lowest-Stock Items</h2>
            <p className="muted" style={{ margin: 0 }}>
              Sorted ascending by stock quantity, then alphabetically by name
            </p>
          </div>
          <Link href="/items" className="card-link">
            View all {totalCatalogItems} items →
          </Link>
        </div>

        {summary.lowestStockItems.length === 0 ? (
          <div style={{ padding: "0 24px 24px" }}>
            <p className="muted">
              No items yet. <Link href="/items">Add your first item</Link>.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>Status</th>
                  <th className="num">Unit Price</th>
                  <th className="num">In Stock</th>
                </tr>
              </thead>
              <tbody>
                {summary.lowestStockItems.map((item) => {
                  const status = stockBadge(item.stock);
                  return (
                    <tr key={item.id}>
                      <td className="cell-strong">{item.name}</td>
                      <td>
                        <span className={status.className}>{status.label}</span>
                      </td>
                      <td className="num">{formatPaise(item.pricePaise)}</td>
                      <td className={`num ${item.stock === 0 ? "stock-zero" : "cell-strong"}`}>
                        {item.stock}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="footer-note">
        <span>Prices stored as integer paise · Single-transaction stock deduction</span>
        <span>ShelfSmart v0.1 · Local SQLite</span>
      </div>
    </div>
  );
}

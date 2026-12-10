import type { Movement } from "../lib/types";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });

export function MovementHistory({ movements }: { movements: Movement[] }) {
  return (
    <section aria-labelledby="history-heading" className="card">
      <h2 id="history-heading">Movement history</h2>
      <p>Every stock change is recorded with who made it and when. Entries cannot be edited or deleted.</p>
      {movements.length === 0 ? (
        <p>No movements recorded yet.</p>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Movement history table">
          <table>
            <caption className="visually-hidden">Stock movements, newest first, times in UK time</caption>
            <thead>
              <tr>
                <th scope="col">When (UK time)</th>
                <th scope="col">Product</th>
                <th scope="col" className="num">Change</th>
                <th scope="col" className="num">Stock after</th>
                <th scope="col">Reason</th>
                <th scope="col">Note</th>
                <th scope="col">By</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td>
                    <time dateTime={m.createdAt}>{dateFormat.format(new Date(m.createdAt))}</time>
                  </td>
                  <td>{m.productName}</td>
                  <td className={`num ${m.change > 0 ? "change-in" : "change-out"}`}>{m.change > 0 ? `+${m.change}` : `−${Math.abs(m.change)}`}</td>
                  <td className="num">{m.quantityAfter}</td>
                  <td className="capitalize">{m.reason}</td>
                  <td>{m.note ?? ""}</td>
                  <td>{m.createdByName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

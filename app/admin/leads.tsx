"use client";
import { useEffect, useState } from "react";
import { exportLeads, loadLeads, removeLead, type Lead } from "@/cms/leads";
export function Leads() {
  const [rows, setRows] = useState<Lead[]>([]);
  const [status, setStatus] = useState("Loading…");
  function refresh() {
    setStatus("Loading…");
    void loadLeads().then((items) => { setRows(items); setStatus(items.length + " recent leads"); })
      .catch(() => setStatus("Unable to load leads. Check Firestore rules and sign in again."));
  }
  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, []);
  return <section><h2>Website leads</h2><p>Latest 500 submissions. Export contains personal information.</p>
    <button type="button" onClick={refresh}>Refresh</button>
    <button type="button" disabled={!rows.length} onClick={() => exportLeads(rows)}>Export CSV</button>
    <p role="status">{status}</p>
    {rows.map((row) => <article key={row.id}><strong>{row.name}</strong><small>{row.created}</small><p style={{ whiteSpace: "pre-wrap" }}>{row.message}</p>
      <button type="button" onClick={() => {
        if (confirm("Permanently delete this lead?")) void removeLead(row.id).then(refresh).catch(() => setStatus("Delete failed."));
      }}>Delete lead</button>
    </article>)}
  </section>;
}

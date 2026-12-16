"use client";
import { addDoc, collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp } from "firebase/firestore";
import { database } from "./firebase";

export async function submitLead(name: string, message: string) {
  if (!name || name.length > 60 || !message || message.length > 1000) throw Error("Invalid message.");
  await addDoc(collection(database(), "leads"), { name, message, consent: true, created: serverTimestamp() });
}
export type Lead = { id: string; name: string; message: string; created: string };
export async function loadLeads(): Promise<Lead[]> {
  const snap = await getDocs(query(collection(database(), "leads"), orderBy("created", "desc"), limit(500)));
  return snap.docs.map((row) => {
    const data = row.data();
    return { id: row.id, name: data.name, message: data.message, created: data.created?.toDate().toISOString() || "" };
  });
}
export async function removeLead(id: string) {
  await deleteDoc(doc(database(), "leads", id));
}
export function exportLeads(rows: Lead[]) {
  const cell = (s: string) => '"' + (/^[\s]*[=+@-]/.test(s) ? "'" + s : s).replaceAll('"', '""') + '"';
  const csv = ["Date,Name,Message", ...rows.map((r) => [r.created, r.name, r.message].map(cell).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "website-leads.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

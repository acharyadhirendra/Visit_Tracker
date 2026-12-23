"use client";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);
const statuses = ["Interested", "Confirmed", "Reminded", "Visited", "Missed"];
const reasons = ["Busy", "Too far", "Price", "Out of stock", "Forgot", "Other"];
const colors: Record<string, string> = {
  Interested: "bg-amber-100", Confirmed: "bg-sky-100", Reminded: "bg-violet-100",
  Visited: "bg-emerald-100", Missed: "bg-rose-100",
};
const input = "rounded-lg border border-slate-300 bg-white p-2";
type Visit = { id: number; name: string; phone: string; item: string; branch: string; visit_at: string; status: string; reason: string | null };

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });
const nice = (s: string) =>
  new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

function WhatsApp({ v }: { v: Visit }) {
  const due = v.visit_at.startsWith(today());
  let label = "", text = "";
  if (v.status === "Confirmed" && due) {
    label = "Send reminder";
    text = `Namaste ${v.name}, a reminder of your visit to our ${v.branch} branch: ${nice(v.visit_at)}. See you soon!`;
  } else if (v.status === "Interested") {
    label = "Send confirmation";
    text = `Namaste ${v.name}, your visit to our ${v.branch} branch for ${v.item} is on ${nice(v.visit_at)}. Does this work?`;
  } else if (v.status === "Missed") {
    label = "Ask why";
    text = `Namaste ${v.name}, we missed you. Was it the time, distance, price or something else?`;
  }
  if (!label) return null;
  return (
    <a className="rounded-lg bg-emerald-700 px-3 py-2 text-white" target="_blank" rel="noreferrer"
      href={`https://wa.me/977${v.phone}?text=${encodeURIComponent(text)}`}>{label}</a>
  );
}

function Dashboard({ rows }: { rows: Visit[] }) {
  const missed = rows.filter((v) => v.status === "Missed");
  const why = [...reasons, "Not recorded"]
    .map((r) => [r, missed.filter((v) => (v.reason ?? "Not recorded") === r).length] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const branches = [...new Set(rows.map((v) => v.branch))];

  return (
    <section className="space-y-2 rounded-xl bg-white p-4">
      <h2 className="font-bold">Why people missed</h2>
      {why.length === 0 && <p>No missed visits yet.</p>}
      {why.map(([r, n]) => (
        <div key={r}>
          <p>{r}: {n}</p>
          <div className="h-2 rounded bg-rose-500" style={{ width: `${(n / missed.length) * 100}%` }} />
        </div>
      ))}
      <h2 className="pt-2 font-bold">Visit rate by branch</h2>
      {branches.map((b) => {
        const came = rows.filter((v) => v.branch === b && v.status === "Visited").length;
        const total = came + missed.filter((v) => v.branch === b).length;
        return (
          <p key={b}>{b}: {total ? `${Math.round((came / total) * 100)}% (${came} of ${total})` : "no results yet"}</p>
        );
      })}
    </section>
  );
}

export default function Staff() {
  const [rows, setRows] = useState<Visit[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [message, setMessage] = useState("");
  const [view, setView] = useState("All");

  async function load() {
    const { data, error } = await supabase.from("visits").select("*").order("visit_at");
    setMessage(error?.message ?? "");
    setRows(data ?? []);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) { setSignedIn(true); load(); }
    });
  }, []);

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(f.get("email")), password: String(f.get("password")),
    });
    if (error) return setMessage(error.message);
    setSignedIn(true);
    load();
  }

  async function logout() {
    await supabase.auth.signOut();
    setSignedIn(false);
    setRows([]);
  }

  async function update(id: number, changes: { status?: string; reason?: string | null }) {
    const { error } = await supabase.from("visits").update(changes).eq("id", id);
    if (error) return setMessage(error.message);
    load();
  }

  if (!signedIn)
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4 text-slate-900">
        <form onSubmit={login} className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-white p-6 shadow">
          <h1 className="text-2xl font-bold">Staff login</h1>
          <input className={input} name="email" type="email" placeholder="Email" required />
          <input className={input} name="password" type="password" placeholder="Password" required />
          <button className="rounded-lg bg-teal-700 p-2 text-white">Log in</button>
          <p className="text-rose-700">{message}</p>
        </form>
      </main>
    );

  const isToday = (v: Visit) => v.visit_at.startsWith(today());
  const shown = rows.filter((v) =>
    view === "All" ? true : view === "Today" ? isToday(v) : v.status === view);
  const count = (s: string) => rows.filter((v) => v.status === s).length;
  const done = count("Visited") + count("Missed");
  const stats = [
    ["Enquiries", rows.length], ["Today", rows.filter(isToday).length],
    ["Visit rate", done ? Math.round((count("Visited") / done) * 100) + "%" : "–"],
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900">
      <div className="mx-auto max-w-2xl space-y-3">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Visit tracker</h1>
          <button onClick={logout} className="underline">Log out</button>
        </header>
        <div className="grid grid-cols-3 gap-2">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-white p-3">
              <p className="text-sm text-slate-600">{label}</p>
              <p className="text-2xl font-bold">{value}</p>
            </div>
          ))}
        </div>
                <Dashboard rows={rows} />~
        <div className="flex flex-wrap gap-2">
          {["All", "Today", ...statuses].map((s) => (
            <button key={s} onClick={() => setView(s)}
              className={`rounded-full px-3 py-1 ${view === s ? "bg-teal-700 text-white" : "bg-white"}`}>{s}</button>
          ))}
        </div>
        <p className="text-rose-700">{message}</p>
        {shown.length === 0 && <p>No shoppers here yet.</p>}
        {shown.map((v) => (
          <article key={v.id} className="rounded-xl bg-white p-4">
            <div className="flex justify-between gap-2">
              <h2 className="font-bold">{v.name}</h2>
              <span className={`rounded-full px-2 text-sm ${colors[v.status]}`}>{v.status}</span>
            </div>
            <p>{v.item}, {v.branch}</p>
            <p className="text-sm text-slate-600">{nice(v.visit_at)} · {v.phone}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select aria-label="Status" className={input} value={v.status}
                onChange={(e) => update(v.id, { status: e.target.value, ...(e.target.value !== "Missed" && { reason: null }) })}>
                {statuses.map((s) => <option key={s}>{s}</option>)}
              </select>
              {v.status === "Missed" && (
                <select aria-label="Reason" className={input} value={v.reason ?? ""}
                  onChange={(e) => update(v.id, { reason: e.target.value || null })}>
                  <option value="">Why missed?</option>
                  {reasons.map((r) => <option key={r}>{r}</option>)}
                </select>
              )}
              <WhatsApp v={v} />
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
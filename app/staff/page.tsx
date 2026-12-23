"use client";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);
const statuses = ["Interested", "Confirmed", "Reminded", "Visited", "Missed"];
const reasons = ["Busy", "Too far", "Price", "Out of stock", "Forgot", "Other"];
const badge: Record<string, string> = {
  Interested: "bg-amber-100 text-amber-900", Confirmed: "bg-sky-100 text-sky-900",
  Reminded: "bg-violet-100 text-violet-900", Visited: "bg-emerald-100 text-emerald-900",
  Missed: "bg-rose-100 text-rose-900",
};
const card = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
const input = "rounded-xl border border-slate-300 bg-white px-3 py-2";

type Shop = { slug: string; name: string; category: string };
type Visit = { id: number; name: string; phone: string; item: string; visit_at: string; status: string; reason: string | null };

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });
const isToday = (v: Visit) => v.visit_at.startsWith(today());
const nice = (s: string) =>
  new Date(s).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
const needsAction = (v: Visit) =>
  v.status === "Interested" || (v.status === "Confirmed" && isToday(v)) || (v.status === "Missed" && !v.reason);

function message(v: Visit, shop: string) {
  if (v.status === "Interested")
    return ["Send confirmation", `Namaste ${v.name}, this is ${shop}. Can we confirm your visit on ${nice(v.visit_at)}?`];
  if (v.status === "Confirmed" && isToday(v))
    return ["Send reminder", `Namaste ${v.name}, a reminder of your visit to ${shop} today, ${nice(v.visit_at)}. See you soon!`];
  if (v.status === "Missed")
    return ["Ask why", `Namaste ${v.name}, we missed you at ${shop}. Was it the time, distance, price or something else?`];
  return null;
}

export default function Staff() {
  const [rows, setRows] = useState<Visit[]>([]);
  const [shop, setShop] = useState<Shop | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState("Needs action");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);

  async function load(slug = shop?.slug) {
    const member = await supabase.from("staff").select("shops(slug, name, category)");
    const list = (member.data ?? []).map((m) => m.shops as unknown as Shop);
    const mine = list.find((x) => x.slug === slug) ?? list[0] ?? null;
    setShops(list);
    setShop(mine);
    if (!mine) return setError(member.error?.message ?? "No shop is linked to this login.");
    const { data, error } = await supabase.from("visits").select("*").eq("shop_slug", mine.slug).order("visit_at");
    setError(error?.message ?? "");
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
    if (error) return setError(error.message);
    setError("");
    setSignedIn(true);
    load();
  }

  async function logout() {
    await supabase.auth.signOut();
    setSignedIn(false);
    setShop(null);
    setShops([]);
    setRows([]);
  }

  async function update(id: number, changes: { status?: string; reason?: string | null }) {
    const { error } = await supabase.from("visits").update(changes).eq("id", id);
    if (error) return setError(error.message);
    load();
  }

  // eslint-disable-next-line @next/next/no-img-element
  const logo = <img src="/logo.png" alt="Visit Tracker" className="h-10 w-auto" />;

  if (!signedIn)
    return (
      <main className="flex min-h-screen items-center justify-center bg-green-950 p-4 text-slate-900">
        <form onSubmit={login} className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-white p-6">
          {logo}
          <h1 className="text-xl font-bold">Staff login</h1>
          <input className={input} name="email" type="email" placeholder="Email" required />
          <input className={input} name="password" type="password" placeholder="Password" required />
          <button className="rounded-xl bg-green-800 p-3 font-bold text-white">Log in</button>
          <p role="alert" className="text-rose-700">{error}</p>
        </form>
      </main>
    );

  const count = (s: string) => rows.filter((v) => v.status === s).length;
  const done = count("Visited") + count("Missed");
  const stats = [
    ["Needs action", rows.filter(needsAction).length, "border-t-amber-500"],
    ["Today", rows.filter(isToday).length, "border-t-sky-500"],
    ["Total bookings", rows.length, "border-t-green-700"],
    ["Visit rate", done ? `${Math.round((count("Visited") / done) * 100)}%` : "–", "border-t-violet-500"],
  ];
  const shown = rows.filter((v) =>
    (view === "All" || (view === "Needs action" ? needsAction(v) : view === "Today" ? isToday(v) : v.status === view)) &&
    `${v.name} ${v.phone}`.toLowerCase().includes(search.toLowerCase()));
  const why = reasons
    .map((r) => [r, rows.filter((v) => v.status === "Missed" && v.reason === r).length] as const)
    .filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          {logo}
          <button onClick={logout} className={input}>Log out</button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map(([label, value, line]) => (
            <div key={label} className={`${card} border-t-4 ${line}`}>
              <p className="text-sm text-slate-600">{label}</p>
              <p className="text-3xl font-bold">{value}</p>
            </div>
          ))}
        </div>
        <p role="alert" className="text-rose-700">{error}</p>

        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <section className="space-y-3">
            <input className={`${input} w-full`} placeholder="Search name or number" aria-label="Search"
              value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              {["Needs action", "Today", "All", ...statuses].map((s) => (
                <button key={s} onClick={() => setView(s)}
                  className={`rounded-full border px-3 py-1 text-sm ${view === s ? "border-green-800 bg-green-800 text-white" : "border-slate-300 bg-white"}`}>{s}</button>
              ))}
            </div>
            {shown.length === 0 && <p className={card}>Nothing to show here.</p>}
            {shown.map((v) => {
              const msg = message(v, shop?.name ?? "our shop");
              return (
                <article key={v.id} className={card}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold">{v.name}</h2>
                      <p className="text-sm text-slate-600">{v.phone}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-sm ${badge[v.status]}`}>{v.status}</span>
                  </div>
                  <p className="mt-2">{v.item}</p>
                  <p className="font-medium text-green-800">{nice(v.visit_at)}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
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
                    {msg && (
                      <a className="rounded-xl bg-green-700 px-4 py-2 font-medium text-white" target="_blank" rel="noreferrer"
                        href={`https://wa.me/977${v.phone}?text=${encodeURIComponent(msg[1])}`}>{msg[0]}</a>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          <aside className="h-fit space-y-4">
          <div className={`${card} space-y-3`}>
            <h2 className="font-bold">Why people missed</h2>
            {why.length === 0 && <p className="text-sm text-slate-600">Pick a reason on missed visits to see patterns here.</p>}
            {why.map(([r, n]) => (
              <div key={r}>
                <p className="text-sm">{r}: {n}</p>
                <div className="h-2 rounded-full bg-rose-500" style={{ width: `${(n / why[0][1]) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className={`${card} space-y-3`}>
            <h2 className="font-bold">Shops</h2>
            {[...new Set(shops.map((x) => x.category))].map((category) => (
              <div key={category} className="space-y-2">
                <p className="text-sm text-slate-600">{category}</p>
                {shops.filter((x) => x.category === category).map((x) => (
                  <button key={x.slug} onClick={() => { setCopied(false); load(x.slug); }}
                    className={`block w-full rounded-xl px-3 py-2 text-left font-bold ${x.slug === shop?.slug ? "bg-green-900 text-white" : "border border-slate-300"}`}>
                    {x.name}
                  </button>
                ))}
              </div>
            ))}
            {shop && (
              <button className="w-full rounded-xl bg-amber-400 px-3 py-2 text-sm font-bold text-slate-900"
                onClick={async () => {
                  await navigator.clipboard.writeText(`${window.location.origin}/s/${shop.slug}`);
                  setCopied(true);
                }}>
                {copied ? "Link copied" : "Copy booking link"}
              </button>
            )}
          </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
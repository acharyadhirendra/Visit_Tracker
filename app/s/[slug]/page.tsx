"use client";
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

type Shop = { slug: string; name: string; phone: string | null; address: string | null };
const TAGLINE = "Book your visit and we will be ready for you.";
const BENEFITS = [
  ["A time set for you", "Tell us when you are coming."],
  ["Confirmed by message", "We check the details with you first."],
  ["A friendly reminder", "So your visit does not slip your mind."],
];

const box = "mt-1 w-full rounded-xl border border-stone-300 bg-white p-3 text-base focus:border-green-700 focus:outline-2 focus:outline-green-700";

export default function Page() {
  return (
    <Suspense fallback={<p className="p-6">Loading…</p>}>
      <Booking />
    </Suspense>
  );
}

function Booking() {
  const { slug } = useParams<{ slug: string }>();
  const [shop, setShop] = useState<Shop | null>();
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  useEffect(() => {
    supabase.from("shops").select("*").eq("slug", slug).maybeSingle()
      .then(({ data, error }) => {
        if (error) setFailed(true);
        else setShop(data);
      });
  }, [slug]);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (new Date(String(data.visit_at)) < new Date())
      return setError("Please choose a time in the future.");
    setBusy(true);
    setError("");
    const { error } = await supabase
      .from("visits")
      .insert({ ...data, consent: data.consent === "on", shop_slug: slug });
    setBusy(false);
    if (error) return setError("We could not save that. Please try again.");
    setDone(String(data.name));
  }

  if (failed) return <p className="p-6">Could not load this page. Please refresh.</p>;
  if (shop === undefined) return <p className="p-6">Loading…</p>;
  if (!shop) return <p className="p-6">We could not find this shop. Please check the link.</p>;

  return (
    <main className="min-h-screen bg-stone-100 text-stone-900">
      <header className="bg-green-950 px-5 pb-16 pt-8 text-white">
        <div className="mx-auto max-w-md">
          <p className="text-2xl font-bold">{shop.name}</p>
          {shop.address && <p className="text-green-100">{shop.address}</p>}
          {shop.phone && <a className="underline" href={`tel:${shop.phone}`}>{shop.phone}</a>}
          <h1 className="mt-6 text-4xl font-bold leading-tight">{TAGLINE}</h1>
          <p className="mt-3 text-green-100">Takes about a minute. No account needed.</p>
        </div>
      </header>

      <div className="mx-auto -mt-8 max-w-md px-4 pb-10">
        <section className="rounded-2xl bg-white p-5 shadow-lg">
          {done ? (
            <div role="status" className="py-6 text-center">
              <h2 className="text-2xl font-bold">Thank you, {done}!</h2>
              <p className="mt-2 text-stone-600">
                We have your request. Our team will message you to confirm.
              </p>
              <button onClick={() => setDone("")} className="mt-5 underline">
                Book another visit
              </button>
            </div>
          ) : (
            <form onSubmit={save} className="space-y-4">
              <label className="block font-medium">
                Your name
                <input className={box} name="name" autoComplete="name" maxLength={80} required />
              </label>
              <label className="block font-medium">
                Mobile number
                <input className={box} name="phone" type="tel" autoComplete="tel-national"
                  placeholder="98XXXXXXXX" pattern="9[0-9]{9}" title="10 digits starting with 9" required />
              </label>
              <label className="block font-medium">
                How can we help you?
                <input className={box} name="item" maxLength={120} required />
              </label>
              <input type="hidden" name="branch" value="Main" />
              <label className="block font-medium">
                When will you come?
                <input className={box} name="visit_at" type="datetime-local" required />
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input className="mt-1" name="consent" type="checkbox" required />
                {shop.name} may message me about this visit.
              </label>
              <button disabled={busy}
                className="w-full rounded-xl bg-green-800 p-4 text-lg font-bold text-white disabled:opacity-50">
                {busy ? "Saving…" : "Book my visit"}
              </button>
              <p role="alert" className="text-rose-700">{error}</p>
              <p className="text-center text-sm text-stone-600">
                Your number is used only to arrange this visit.
              </p>
            </form>
          )}
        </section>

        <ul className="mt-6 space-y-3">
          {BENEFITS.map(([title, text]) => (
            <li key={title} className="rounded-xl border-l-4 border-green-700 bg-white p-4">
              <p className="font-bold">{title}</p>
              <p className="text-stone-600">{text}</p>
            </li>
          ))}
        </ul>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Powered by Visit Tracker" className="mx-auto mt-8 w-40 rounded-lg bg-white p-2" />
      </div>
    </main>
  );
}
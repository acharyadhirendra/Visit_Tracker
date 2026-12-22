"use client";
import { useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);
const box = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-3";
const fields = [
  { name: "name", label: "Your name", maxLength: 80 },
  { name: "phone", label: "Mobile number", pattern: "9[0-9]{9}", inputMode: "numeric" as const },
  { name: "item", label: "What are you looking for?", maxLength: 120 },
];

export default function Home() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (new Date(String(data.visit_at)) < new Date())
      return setMessage("Please choose a time in the future.");
    setBusy(true);
    const { error } = await supabase
      .from("visits")
      .insert({ ...data, consent: data.consent === "on" });
    setBusy(false);
    if (error) return setMessage("Could not save. Please try again.");
    form.reset();
    setMessage("Thank you! Your visit request is saved.");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-teal-800 p-4 text-slate-900">
      <div className="w-full max-w-md rounded-2xl bg-white p-6">
        <h1 className="text-3xl font-bold">Plan your visit</h1>
        <p className="mb-5 text-slate-600">Tell us when you are coming and we will be ready.</p>
        <form onSubmit={save} className="space-y-4">
          {fields.map(({ label, ...field }) => (
            <label key={field.name} className="block">
              {label}
              <input className={box} {...field} required />
            </label>
          ))}
          <label className="block">
            Branch
            <select className={box} name="branch">
              <option>Koteshwor</option>
              <option>New Road</option>
            </select>
          </label>
          <label className="block">
            Date and time
            <input className={box} name="visit_at" type="datetime-local" required />
          </label>
          <label className="flex gap-2">
            <input name="consent" type="checkbox" required />
            You may message me about this visit
          </label>
          <button disabled={busy} className="w-full rounded-lg bg-teal-700 p-3 font-bold text-white disabled:opacity-50">
            {busy ? "Saving…" : "Save visit"}
          </button>
          <p role="status">{message}</p>
        </form>
      </div>
    </main>
  );
}
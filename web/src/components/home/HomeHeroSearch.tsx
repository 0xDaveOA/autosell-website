"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

const MAKES = [
  "Toyota",
  "Honda",
  "Hyundai",
  "Mercedes-Benz",
  "BMW",
  "Ford",
  "Kia",
  "Nissan",
  "Volkswagen",
  "Lexus",
  "Mitsubishi",
  "Acura",
  "Suzuki",
];

const LOCATIONS = ["Accra", "Kumasi", "Tema", "Takoradi", "Tamale", "Cape Coast", "Sunyani", "Koforidua"];

const PRICES = [
  { label: "Any price", value: "" },
  { label: "Under ₵50,000", value: "0-50000" },
  { label: "₵50,000 – ₵100,000", value: "50000-100000" },
  { label: "₵100,000 – ₵200,000", value: "100000-200000" },
  { label: "₵200,000 – ₵500,000", value: "200000-500000" },
  { label: "Above ₵500,000", value: "500000-" },
];

const selectCls =
  "h-11 w-full min-w-0 cursor-pointer appearance-none rounded-xl bg-[#F6F7F9] px-3.5 text-sm font-medium text-[#1A1F2E] outline-none transition-colors hover:bg-[#F0F2F5] focus:bg-white focus:ring-2 focus:ring-[#E8500A]/30 sm:rounded-full";

/** Compact hero search — same query params as before (make, location, price → /cars). */
export function HomeHeroSearch() {
  const router = useRouter();
  const [make, setMake] = useState("");
  const [location, setLocation] = useState("");
  const [price, setPrice] = useState("");

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (make) p.set("make", make);
    if (location) p.set("location", location);
    if (price) p.set("price", price);
    const qs = p.toString();
    router.push(qs ? `/cars?${qs}` : "/cars");
  };

  return (
    <form
      onSubmit={search}
      role="search"
      aria-label="Search cars"
      className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E6E9ED] bg-white p-2 shadow-[0_10px_30px_-18px_rgba(16,24,40,0.25)] sm:flex sm:items-center sm:rounded-full"
    >
      <label className="sr-only" htmlFor="hero-make">Make</label>
      <select id="hero-make" className={selectCls} value={make} onChange={(e) => setMake(e.target.value)}>
        <option value="">Any make</option>
        {MAKES.map((m) => (
          <option key={m} value={m}>{m}</option>
        ))}
      </select>

      <label className="sr-only" htmlFor="hero-location">Location</label>
      <select id="hero-location" className={selectCls} value={location} onChange={(e) => setLocation(e.target.value)}>
        <option value="">Any location</option>
        {LOCATIONS.map((l) => (
          <option key={l} value={l}>{l}</option>
        ))}
      </select>

      <label className="sr-only" htmlFor="hero-price">Price</label>
      <select
        id="hero-price"
        className={selectCls}
        value={price}
        onChange={(e) => setPrice(e.target.value)}
      >
        {PRICES.map((p) => (
          <option key={p.value || "any"} value={p.value}>{p.label}</option>
        ))}
      </select>

      <button
        type="submit"
        className="btn-primary font-display inline-flex h-11 shrink-0 items-center justify-center gap-2 !rounded-xl px-5 text-sm sm:!rounded-full"
      >
        <Search className="h-4 w-4" aria-hidden />
        Search
      </button>
    </form>
  );
}

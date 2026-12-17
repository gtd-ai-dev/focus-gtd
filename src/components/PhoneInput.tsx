"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, Phone, Search } from "lucide-react";
import FLAGS from "./flags.generated";
import {
  COUNTRIES,
  formatNational,
  type Country,
} from "@/lib/phone";

export function Flag({ iso, className }: { iso: string; className?: string }) {
  const Svg = FLAGS[iso];
  if (!Svg) return <span className={className} />;
  return (
    <Svg
      aria-hidden="true"
      className={`${className ?? ""} rounded-[2px] shadow-[0_0_0_1px_rgba(15,23,42,0.12)]`}
    />
  );
}

interface PhoneInputProps {
  country: Country;
  national: string;
  onChange: (country: Country, national: string) => void;
  id?: string;
  disabled?: boolean;
}

/** Country dropdown (flag + ISO + dial code, e.g. "🇧🇷 BR +55") plus the national number. */
export function PhoneInput({ country, national, onChange, id, disabled }: PhoneInputProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, "");
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso.toLowerCase() === q ||
        c.dial.startsWith(q)
    );
  }, [query]);

  return (
    <div ref={rootRef} className="relative flex gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`País do telefone: ${country.name} +${country.dial}`}
        className="shrink-0 flex items-center gap-1.5 pl-2.5 pr-2 py-2.5 text-sm border border-slate-200 rounded-lg bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30 focus:border-[#2564cf] disabled:opacity-60"
      >
        <Flag iso={country.iso} className="w-5 h-auto" />
        <span className="font-medium text-slate-700">{country.iso}</span>
        <span className="text-slate-500">+{country.dial}</span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      <div className="relative flex-1">
        <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          disabled={disabled}
          value={national}
          onChange={(e) => onChange(country, formatNational(country, e.target.value))}
          placeholder={country.iso === "BR" ? "(11) 98765-4321" : "Número"}
          className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30 focus:border-[#2564cf] disabled:opacity-60"
        />
      </div>

      {open && (
        <div className="absolute z-30 left-0 top-full mt-1 w-72 max-w-[calc(100vw-3rem)] bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
          <div className="relative border-b border-slate-100">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar país ou código"
              aria-label="Buscar país"
              className="w-full pl-9 pr-3 py-2.5 text-sm focus:outline-none"
            />
          </div>
          <ul id={listId} role="listbox" className="max-h-60 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-sm text-slate-400">Nenhum país encontrado</li>
            )}
            {filtered.map((c) => (
              <li key={c.iso} role="option" aria-selected={c.iso === country.iso}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(c, formatNational(c, national));
                    setOpen(false);
                    setQuery("");
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-slate-50 ${
                    c.iso === country.iso ? "bg-[#eef4ff]" : ""
                  }`}
                >
                  <Flag iso={c.iso} className="w-5 h-auto shrink-0" />
                  <span className="flex-1 truncate text-slate-800">{c.name}</span>
                  <span className="text-slate-400 text-xs">
                    {c.iso} +{c.dial}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

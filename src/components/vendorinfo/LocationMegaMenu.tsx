"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  useGetDivisionsQuery,
  useGetDistrictsQuery,
  useGetThanasQuery,
  type Location,
} from "@/features/locationApi";

export interface LocationSelection {
  divisionId: string;
  districtId: string;
  thanaId: string;
  city: string; // division name — matches the legacy address payload
  zone: string; // district name
  area: string; // thana name
}

interface Props {
  display: string;
  open: boolean;
  onToggle: () => void;
  onSelect: (sel: LocationSelection) => void;
  loading?: boolean;
}

const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg
    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
  </svg>
);

const SpinnerIcon = () => (
  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
  </svg>
);

const itemCls = (active: boolean) =>
  `w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] transition-colors ${
    active
      ? "bg-primary/10 text-primary font-semibold"
      : "text-slate-600 hover:bg-slate-50"
  }`;

/**
 * Compact 3-level cascading location picker (Division → District → Thana).
 * Hover drills on desktop; tap drills on touch devices. One level is
 * revealed at a time; the active path is highlighted and summarized.
 */
export default function LocationMegaMenu({
  display,
  open,
  onToggle,
  onSelect,
  loading,
}: Props) {
  const [activeDivisionId, setActiveDivisionId] = useState("");
  const [activeDistrictId, setActiveDistrictId] = useState("");
  const [query, setQuery] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);

  const { data: divisionsData, isLoading: divisionsLoading } =
    useGetDivisionsQuery();
  const { data: districtsData, isFetching: districtsFetching } =
    useGetDistrictsQuery(activeDivisionId || undefined, {
      skip: !activeDivisionId,
    });
  const { data: thanasData, isFetching: thanasFetching } =
    useGetThanasQuery(activeDistrictId || undefined, {
      skip: !activeDistrictId,
    });

  const divisions: Location[] = divisionsData?.data || [];
  const districts: Location[] = districtsData?.data || [];
  const thanas: Location[] = thanasData?.data || [];

  const q = query.trim().toLowerCase();
  const filter = (arr: Location[]) =>
    q ? arr.filter((l) => l.name.toLowerCase().includes(q)) : arr;

  const filteredDivisions = useMemo(() => filter(divisions), [divisions, q]);
  const filteredDistricts = useMemo(() => filter(districts), [districts, q]);
  const filteredThanas = useMemo(() => filter(thanas), [thanas, q]);

  const activeDivision = divisions.find((d) => d.id === activeDivisionId);
  const activeDistrict = districts.find((d) => d.id === activeDistrictId);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onToggle();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, onToggle]);

  // Reset drill-down when the panel closes
  useEffect(() => {
    if (!open) {
      setActiveDivisionId("");
      setActiveDistrictId("");
      setQuery("");
    }
  }, [open]);

  const handleThanaClick = (thana: Location) => {
    if (!activeDivision || !activeDistrict) return;
    onSelect({
      divisionId: activeDivision.id,
      districtId: activeDistrict.id,
      thanaId: thana.id,
      city: activeDivision.name,
      zone: activeDistrict.name,
      area: thana.name,
    });
  };

  const columnHeader = (label: string, hint?: string) => (
    <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/70">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      {hint && <p className="text-[11px] text-slate-500 truncate mt-0.5">{hint}</p>}
    </div>
  );

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-medium transition-all focus:outline-none ${
          open ? "border-primary bg-white" : "border-slate-200 hover:border-slate-300"
        }`}
      >
        <span
          className={`text-left truncate pr-2 ${display !== "Select area, district, division" ? "text-slate-900" : "text-slate-400"}`}
        >
          {display}
        </span>
        <ChevronIcon open={open} />
      </button>

      {open && (
        <div className="absolute z-[100] left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
          {/* Search */}
          <div className="p-2.5 border-b border-slate-100">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search division, district or thana…"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-primary"
              autoFocus
            />
          </div>

          {/* Active path breadcrumb */}
          {(activeDivision || activeDistrict) && (
            <div className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-100 bg-primary/5 text-[11px] font-semibold text-primary">
              <span className="truncate">{activeDivision?.name || "Division"}</span>
              {activeDistrict && (
                <>
                  <span className="text-slate-300">›</span>
                  <span className="truncate">{activeDistrict.name}</span>
                </>
              )}
              <span className="text-slate-300">›</span>
              <span className="text-slate-400 font-medium">Select thana</span>
            </div>
          )}

          <div className="flex max-h-[55vh] sm:max-h-80 overflow-hidden">
            {/* Column 1 — Divisions */}
            <div className="w-1/3 min-w-0 border-r border-slate-100 overflow-y-auto">
              {columnHeader("Division")}
              {divisionsLoading || loading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-slate-500 text-sm">
                  <SpinnerIcon /> Loading…
                </div>
              ) : filteredDivisions.length === 0 ? (
                <div className="py-6 text-center text-sm text-slate-400">No matches</div>
              ) : (
                filteredDivisions.map((div) => (
                  <button
                    key={div.id}
                    type="button"
                    onClick={() => {
                      setActiveDivisionId(div.id);
                      setActiveDistrictId("");
                    }}
                    onMouseEnter={() => {
                      if (window.matchMedia("(hover: hover)").matches) {
                        setActiveDivisionId(div.id);
                        setActiveDistrictId("");
                      }
                    }}
                    className={itemCls(activeDivisionId === div.id)}
                  >
                    <span className="truncate">{div.name}</span>
                    <svg className="w-3.5 h-3.5 ml-auto flex-shrink-0 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                ))
              )}
            </div>

            {/* Column 2 — Districts */}
            <div
              className={`w-1/3 min-w-0 border-r border-slate-100 overflow-y-auto transition-opacity ${
                activeDivisionId ? "opacity-100" : "opacity-40"
              }`}
            >
              {columnHeader("District", activeDivision?.name)}
              {!activeDivisionId ? (
                <div className="py-8 text-center text-xs text-slate-400 px-3">
                  Select a division to see districts
                </div>
              ) : districtsFetching ? (
                <div className="flex items-center justify-center gap-2 py-8 text-slate-500 text-sm">
                  <SpinnerIcon /> Loading…
                </div>
              ) : filteredDistricts.length === 0 ? (
                <div className="py-6 text-center text-sm text-slate-400">No districts</div>
              ) : (
                filteredDistricts.map((dis) => (
                  <button
                    key={dis.id}
                    type="button"
                    onClick={() => setActiveDistrictId(dis.id)}
                    onMouseEnter={() => {
                      if (window.matchMedia("(hover: hover)").matches) {
                        setActiveDistrictId(dis.id);
                      }
                    }}
                    className={itemCls(activeDistrictId === dis.id)}
                  >
                    <span className="truncate">{dis.name}</span>
                    <svg className="w-3.5 h-3.5 ml-auto flex-shrink-0 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                ))
              )}
            </div>

            {/* Column 3 — Thanas */}
            <div
              className={`w-1/3 min-w-0 overflow-y-auto transition-opacity ${
                activeDistrictId ? "opacity-100" : "opacity-40"
              }`}
            >
              {columnHeader("Thana / Upazila", activeDistrict?.name)}
              {!activeDistrictId ? (
                <div className="py-8 text-center text-xs text-slate-400 px-3">
                  Select a district to see thanas
                </div>
              ) : thanasFetching ? (
                <div className="flex items-center justify-center gap-2 py-8 text-slate-500 text-sm">
                  <SpinnerIcon /> Loading…
                </div>
              ) : filteredThanas.length === 0 ? (
                <div className="py-6 text-center text-sm text-slate-400">No thanas</div>
              ) : (
                filteredThanas.map((thana) => (
                  <button
                    key={thana.id}
                    type="button"
                    onClick={() => handleThanaClick(thana)}
                    className={`${itemCls(false)} font-medium`}
                  >
                    <span className="truncate">{thana.name}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

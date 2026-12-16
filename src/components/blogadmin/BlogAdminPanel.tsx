"use client";
import React, { useState } from "react";
import { Newspaper, FolderTree, Menu as MenuIcon, PanelBottom, Palette, ExternalLink } from "lucide-react";
import Link from "next/link";
import PostsTab from "./PostsTab";
import CategoriesTab from "./CategoriesTab";
import NavMenuTab from "./NavMenuTab";
import FooterTab from "./FooterTab";
import SiteSettingsTab from "./SiteSettingsTab";

type TabKey = "posts" | "categories" | "nav" | "footer" | "settings";

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: "posts", label: "Posts", icon: <Newspaper size={14} /> },
  { key: "categories", label: "Categories", icon: <FolderTree size={14} /> },
  { key: "nav", label: "Navigation", icon: <MenuIcon size={14} /> },
  { key: "footer", label: "Footer", icon: <PanelBottom size={14} /> },
  { key: "settings", label: "Site Settings", icon: <Palette size={14} /> },
];

export default function BlogAdminPanel() {
  const [tab, setTab] = useState<TabKey>("posts");

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 pb-10 pt-4">
      {/* Header — same chrome as ThemeWorkspaceShell */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
            <Newspaper className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">Blog Content</h1>
            <p className="mt-0.5 text-[12px] leading-5 text-slate-500 sm:text-[13px]">
              Manage posts, categories and site chrome — live on blog.finixmart.com.bd.
            </p>
          </div>
        </div>
        <Link
          href="https://blog.finixmart.com.bd"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[12px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50"
        >
          <ExternalLink className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          View live blog
        </Link>
      </div>

      {/* Tab chips */}
      <nav aria-label="Blog sections" className="mb-4 flex flex-wrap items-center gap-1.5">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                active
                  ? "border-primary bg-primary-tint text-primary shadow-[0_1px_2px_rgba(22,130,212,0.08)]"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {t.icon}
              <span className="whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </nav>

      {tab === "posts" && <PostsTab />}
      {tab === "categories" && <CategoriesTab />}
      {tab === "nav" && <NavMenuTab />}
      {tab === "footer" && <FooterTab />}
      {tab === "settings" && <SiteSettingsTab />}
    </div>
  );
}

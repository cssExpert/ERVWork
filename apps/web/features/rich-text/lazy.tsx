"use client";

import dynamic from "next/dynamic";

/** The editor is large, so it loads only where someone can write. */
export const RichTextEditor = dynamic(() => import("./editor"), { ssr: false, loading: () => <div className="h-[6.5rem] rounded-md border bg-card" /> });

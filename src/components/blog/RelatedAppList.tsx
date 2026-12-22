"use client";

import Image from "next/image";
import type { RawProject } from "@/lib/projects/types";
import { WorkLinks } from "@/components/WorkLinks";

export type RelatedApp = Pick<
  RawProject,
  "id" | "name" | "emoji" | "favicon" | "highlight" | "liveUrl" | "githubUrl" | "githubVisibility"
>;

/**
 * "ポートフォリオで詳細を見る" deep-links to the detail modal on the home page (`/?work=<id>`,
 * the same URL the portal itself uses), beside the live site and GitHub links from WorkLinks.
 */
export function RelatedAppList({ apps }: { apps: RelatedApp[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {apps.map((app) => (
        <li key={app.id} className="rounded-xl border border-white/8 bg-white/3 p-4">
          <h3 className="flex items-center gap-2 text-base font-bold text-white">
            {app.favicon ? (
              <Image src={app.favicon} alt="" width={18} height={18} className="shrink-0 rounded-sm object-contain" unoptimized />
            ) : (
              <span aria-hidden="true" className="text-base leading-none">
                {app.emoji}
              </span>
            )}
            {app.name}
          </h3>
          {app.highlight && <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{app.highlight}</p>}
          <div className="mt-3">
            <a
              href={`/?work=${app.id}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-white/8 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15 sm:min-h-9"
            >
              ポートフォリオで詳細を見る
            </a>
          </div>
          <WorkLinks project={app} />
        </li>
      ))}
    </ul>
  );
}

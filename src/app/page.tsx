import type { Metadata } from "next";
import { PortfolioHeader } from "@/components/PortfolioHeader";
import { StatsSummary } from "@/components/StatsSummary";
import { ProjectTable } from "@/components/ProjectTable";
import { FeaturedWorks } from "@/components/FeaturedWorks";
import { ClientWork } from "@/components/ClientWork";
import { rawProjects } from "@/lib/projects";
import { computePortfolioStats } from "@/lib/stats";
import { formatJst } from "@/lib/fetched-at";
import { enrichProjectsWithVersions } from "@/lib/repo-versions";
import { getVersionStatuses } from "@/lib/version-status";
import { getLastCommitDates } from "@/lib/github";
import { selectFeatured, selectRest } from "@/lib/featured";
import {
  collectVersionCheckEntries,
  filterVersionStatusesForProjects,
} from "@/lib/version-filter";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <div className="min-h-screen bg-[#080c14] text-slate-100">
      <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-12 lg:px-8">
        <PortfolioHeader />
        <StatsSummary stats={computePortfolioStats(rawProjects)} />

        <main>
          <ProjectDataLoader />
        </main>

        <footer className="mt-16 border-t border-white/5 pt-8 text-center text-xs text-slate-400">
          <a
            href="https://github.com/tktk7l9"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center px-2 transition-colors hover:text-slate-300"
          >
            github.com/tktk7l9
          </a>
        </footer>
      </div>
    </div>
  );
}

async function ProjectDataLoader() {
  const projects = await enrichProjectsWithVersions(rawProjects);
  const fetchedAt = new Date();

  // Apps that declare staticTech are excluded from npm tracking (see collectVersionCheckEntries)
  const allEntries = collectVersionCheckEntries(projects);
  const publicRepos = projects
    .filter((p) => p.githubVisibility === "public")
    .map((p) => ({ id: p.id, githubUrl: p.githubUrl }));

  const [{ statuses: versionStatuses, latestVersions }, lastCommitDates] = await Promise.all([
    getVersionStatuses(allEntries),
    getLastCommitDates(publicRepos),
  ]);

  const featured = selectFeatured(projects);
  const rest = selectRest(projects);
  const clientWorks = projects.filter((p) => p.kind === "client");

  // ProjectTable shows only rest, so pass versionStatuses narrowed to the
  // techName@version keys of the rows it lists
  // (counting featured / clientWorks too would make "アップデートあり N 件"
  //  disagree with what the table shows). The FeaturedWorks modal needs
  //  every project including featured, so it gets the full map.
  const restVersionStatuses = filterVersionStatusesForProjects(versionStatuses, rest);

  return (
    <>
      <FeaturedWorks
        projects={featured}
        versionStatuses={versionStatuses}
        latestVersions={latestVersions}
        lastCommitDates={lastCommitDates}
      />

      <ClientWork projects={clientWorks} />

      <section>
        <div className="mb-3 flex items-baseline gap-3">
          <h2 className="text-lg font-bold text-white sm:text-xl">
            他の作品
          </h2>
          <span className="text-sm text-muted tabular-nums">{rest.length} 件</span>
          {/* The page is built ahead of time and rebuilt on a schedule, so show when the
              versions and commit dates were fetched instead of a refresh button (SHIG 55) */}
          <span className="ml-auto text-xs text-muted tabular-nums">
            取得 <time dateTime={fetchedAt.toISOString()}>{formatJst(fetchedAt)}</time>
          </span>
        </div>
        <ProjectTable
          projects={rest}
          versionStatuses={restVersionStatuses}
          latestVersions={latestVersions}
          lastCommitDates={lastCommitDates}
        />
      </section>
    </>
  );
}

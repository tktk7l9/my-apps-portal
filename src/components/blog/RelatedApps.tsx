import type { RawProject } from "@/lib/projects";
import { RelatedAppList } from "@/components/blog/RelatedAppList";

/**
 * Apps an article is about. The cards are a client component that gets only the fields it
 * shows: rendered here, each card's markup would be repeated in the RSC payload as an inline
 * script of its own, and a digest naming every app would list more script hashes than one
 * _headers line may hold (2,000 characters, see scripts/export-static.mjs).
 */
export function RelatedApps({ projects }: { projects: RawProject[] }) {
  if (projects.length === 0) return null;

  return (
    <section aria-labelledby="related-apps-heading" className="mt-12">
      <h2 id="related-apps-heading" className="mb-3 text-lg font-bold text-white">
        この記事のアプリ
      </h2>
      <RelatedAppList
        apps={projects.map(({ id, name, emoji, favicon, highlight, liveUrl, githubUrl, githubVisibility }) => ({
          id,
          name,
          emoji,
          favicon,
          highlight,
          liveUrl,
          githubUrl,
          githubVisibility,
        }))}
      />
    </section>
  );
}

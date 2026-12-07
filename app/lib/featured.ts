/**
 * The home page's featured set: ranked projects that have a page, best rank first.
 * `featuredRank` requiring a body is also a build invariant; filtering here means
 * the front door can never link to a page that does not exist.
 */
export function featuredProjects<T extends { featuredRank: number | null; hasBody: boolean }>(projects: T[]): T[] {
  return projects
    .filter((p) => p.featuredRank !== null && p.hasBody)
    .sort((a, b) => (a.featuredRank as number) - (b.featuredRank as number))
    .slice(0, 3)
}

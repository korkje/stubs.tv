import { redirect } from "next/navigation";

/** Search used to be a page. It is a layer over any page now (NavBar), so old
 *  links open it over the feed. */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  redirect(`/app?search=${encodeURIComponent(typeof q === "string" ? q : "")}`);
}

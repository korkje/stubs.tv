import Image from "next/image";

/**
 * Landscape artwork behind the top of a title page. Runs the full width and
 * sits flush under the nav, and its foot fades into the page.
 *
 * On phones it heads the page in place of the poster, which would eat most of
 * the fold, with the content riding up onto its foot. From the sm breakpoint
 * the poster is there, and the artwork becomes a faint wash behind it and the
 * text, taking up no room. Both are `.backdrop` in globals.css; whatever
 * follows it needs a position of its own to land on top.
 */
export function Backdrop({ url, alt }: { url: string; alt: string }) {
  return (
    <div className="backdrop">
      <Image src={url} alt={alt} width={1920} height={1080} sizes="100vw" priority />
    </div>
  );
}

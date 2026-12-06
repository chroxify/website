import { ArticleLayout, mdxComponents, useEntry } from "@/components/article";
import { CraftGrid } from "@/components/home";
import { LoadFailed } from "@/components/ui";
import { crafts, findBySlug } from "@/content/collections";
import { canOpen } from "@/lib/draft";
import { useTitle } from "@/lib/title";
import { NotFoundPage } from "./not-found";

/* /crafts: the home page's Experiments list on a page of its own, the
   same rows and the same still beside the pointer, nothing added. */
export function CraftsIndexPage() {
  useTitle("Crafts");
  return (
    <div>
      <h1 className="sr-only">Crafts</h1>
      <CraftGrid id="crafts" title="Crafts" />
    </div>
  );
}

/* /crafts/:slug: the craft's page in the article layout, its live demo
   in a demo frame. Until the body's chunk lands, the still holds its
   place so the page does not jump. */
export function CraftPage({ slug }: { slug: string }) {
  const source = findBySlug(crafts, slug);
  if (!source || !canOpen(source.meta)) return <NotFoundPage />;
  return <Craft key={slug} source={source} />;
}

function Craft({ source }: { source: (typeof crafts)[number] }) {
  const { meta } = source;
  useTitle(meta.title);
  const { entry, failed, late } = useEntry(source);
  const Body = entry?.default;
  return (
    <ArticleLayout
      title={meta.title}
      description={meta.description}
      date={meta.date}
      draft={meta.draft}
      headings={entry?.headings ?? []}
      arriving={late}
    >
      {Body ? (
        // .craft-body: the demo the home page's floating still grows into
        // (global.css, Page transitions).
        <div className="craft-body contents">
          <Body components={mdxComponents} />
        </div>
      ) : failed ? (
        <LoadFailed />
      ) : (
        <div aria-busy className="min-h-[60vh]" />
      )}
    </ArticleLayout>
  );
}

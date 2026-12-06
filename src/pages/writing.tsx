import { ArticleLayout, mdxComponents, useEntry } from "@/components/article";
import { Count, PostRow, Rows, Section } from "@/components/home";
import { LoadFailed } from "@/components/ui";
import { findBySlug, postRows, posts } from "@/content/collections";
import { canOpen } from "@/lib/draft";
import { useTitle } from "@/lib/title";
import { NotFoundPage } from "./not-found";

/* /writing: every post, newest first, as the home page's Writing section
   draws them, with nothing around it. */
export function WritingIndexPage() {
  useTitle("Writing");
  return (
    <div>
      <h1 className="sr-only">Writing</h1>
      <Section id="writing" title="Writing" aside={<Count value={postRows.length} label="posts" />}>
        {postRows.length === 0 ? (
          <p className="py-2 text-sm text-fg-2">Nothing published yet. The first posts, with live demos in them, are on their way.</p>
        ) : (
          <Rows label="Posts">
            {postRows.map((post) => (
              <PostRow key={post.slug} post={post} />
            ))}
          </Rows>
        )}
      </Section>
    </div>
  );
}

/* /writing/:slug: one post in the article layout. Its title and line show
   at once from the frontmatter; the body follows when its chunk lands. */
export function PostPage({ slug }: { slug: string }) {
  const source = findBySlug(posts, slug);
  if (!source || !canOpen(source.meta)) return <NotFoundPage />;
  return <Post key={slug} source={source} />;
}

function Post({ source }: { source: (typeof posts)[number] }) {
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
      {Body ? <Body components={mdxComponents} /> : failed ? <LoadFailed /> : <div className="min-h-[60vh]" aria-busy />}
    </ArticleLayout>
  );
}

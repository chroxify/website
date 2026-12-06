import { postRows } from "@/content/collections";
import { latestPosts, type PostSummary, postHref, showsAllPostsLink } from "@/content/home";
import { formatPostDate } from "@/lib/period";
import { Leader, RowItem, RowMeta, RowName, Rows } from "./row";
import { Section, SectionLink } from "./section";
import { SoonBadge } from "./soon-badge";

/* The latest posts, one row each: title, dots, month, at the height of
   the rows under a job. No arrow: the hover surface already says a row
   opens. With none published, one quiet line keeps the section's place. */
export function WritingList({ posts = postRows }: { posts?: readonly PostSummary[] }) {
  const latest = latestPosts(posts);
  return (
    <Section
      id="writing"
      title="Writing"
      aside={showsAllPostsLink(posts.length) ? <SectionLink href="/writing">{`All ${posts.length} posts`}</SectionLink> : undefined}
    >
      {latest.length === 0 ? (
        <p className="py-2 text-sm text-fg-2">
          Nothing published yet. The first posts, with live demos in them, are on their way.
        </p>
      ) : (
        <Rows label="Latest writing">
          {latest.map((post) => (
            <PostRow key={post.slug} post={post} />
          ))}
        </Rows>
      )}
    </Section>
  );
}

/* One post as a row: its title, dots, and its month. A draft is not a
   link: its title stays quiet and a "Soon" badge takes the month's place.
   Shared with /writing. */
export function PostRow({ post }: { post: PostSummary }) {
  if (post.draft) {
    return (
      <RowItem dense linked={false}>
        <div className="flex min-w-0 items-baseline gap-2 text-sm">
          <span className="min-w-0 text-pretty text-fg-2">{post.title}</span>
          <Leader />
          <SoonBadge />
        </div>
      </RowItem>
    );
  }
  return (
    <RowItem dense>
      <div className="flex min-w-0 items-baseline gap-2 text-sm">
        <RowName href={postHref(post)} external={false} wrap className="text-fg-4">
          {post.title}
        </RowName>
        <Leader />
        <RowMeta>
          <time dateTime={post.date}>{formatPostDate(post.date)}</time>
        </RowMeta>
      </div>
    </RowItem>
  );
}

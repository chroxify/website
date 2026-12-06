import { MotionConfig } from "motion/react";
import { Route, Switch } from "wouter";
import { Shell } from "@/components/shell";
import { HomePage } from "@/pages/home";
import { CraftPage, CraftsIndexPage, NotFoundPage, PostPage, TxtPage, WorkPage, WritingIndexPage } from "@/pages/lazy";

export function App() {
  /* reducedMotion="user": Motion skips transform and layout animation
     when the system asks for reduced motion, as the CSS in global.css does. */
  return (
    <MotionConfig reducedMotion="user">
      <Switch>
        {/* /txt is nothing but text: no header, no footer, no eggs on it. */}
        <Route path="/txt" component={TxtPage} />
        <Route>
          <Site />
        </Route>
      </Switch>
    </MotionConfig>
  );
}

function Site() {
  return (
    <Shell>
      {/* Pages other than home load as chunks (pages/lazy.ts), fetched
          before a page hydrates, prerenders or is navigated to. */}
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/writing" component={WritingIndexPage} />
        <Route path="/writing/:slug">{(params) => <PostPage slug={params.slug} />}</Route>
        <Route path="/crafts" component={CraftsIndexPage} />
        <Route path="/crafts/:slug">{(params) => <CraftPage slug={params.slug} />}</Route>
        <Route path="/work/:slug">{(params) => <WorkPage slug={params.slug} />}</Route>
        <Route component={NotFoundPage} />
      </Switch>
    </Shell>
  );
}

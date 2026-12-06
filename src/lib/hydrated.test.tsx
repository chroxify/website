import { expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { useHydrated } from "./hydrated";

function Probe() {
  return <span>{useHydrated() ? "client" : "server"}</span>;
}

test("reads false while the server renders, so the prerender draws the stand-in", () => {
  expect(renderToString(<Probe />)).toBe("<span>server</span>");
});

import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { QueryClient } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import { trpc } from "@/lib/trpc";
import { AppTree } from "./AppTree";
import { CONSTELLATION_VISIBLE } from "@shared/constellation/visibility";

function makeClients() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const trpcClient = trpc.createClient({
    links: [
      httpBatchLink({
        url: "http://localhost/api/trpc",
        transformer: superjson,
      }),
    ],
  });
  return { queryClient, trpcClient };
}

describe("AppTree SSR-safety", () => {
  it("renders to a string in node without touching window/document/localStorage", () => {
    const { queryClient, trpcClient } = makeClients();

    const html = renderToString(
      <AppTree
        queryClient={queryClient}
        trpcClient={trpcClient}
        location="/iching"
      />
    );

    // Stable marker from SiteLayout's header (renders before the lazy routes).
    expect(html).toContain("דרך הרוח");
  });

  it.runIf(CONSTELLATION_VISIBLE)("gives the constellation table the whole screen, without the site header", () => {
    const { queryClient, trpcClient } = makeClients();
    const at = (location: string) =>
      renderToString(
        <AppTree
          queryClient={queryClient}
          trpcClient={trpcClient}
          location={location}
        />
      );
    for (const path of ["/constellation/table", "/constellation/table/"]) {
      expect(at(path), path).not.toContain("<header");
      expect(at(path), path).toContain('id="main"');
    }
    expect(at("/constellation")).toContain("<header");
  });

  it.runIf(!CONSTELLATION_VISIBLE)("keeps the site header on the hidden constellation paths", () => {
    const { queryClient, trpcClient } = makeClients();
    for (const path of ["/constellation", "/constellation/table", "/constellation/session"]) {
      const html = renderToString(
        <AppTree queryClient={queryClient} trpcClient={trpcClient} location={path} />
      );
      expect(html, path).toContain("<header");
    }
  });

  it("honours the injected location (wouter ssrPath)", () => {
    const { queryClient, trpcClient } = makeClients();

    // Different routes must both render without crashing in node.
    for (const location of ["/", "/iching"]) {
      const html = renderToString(
        <AppTree
          queryClient={queryClient}
          trpcClient={trpcClient}
          location={location}
        />
      );
      expect(html.length).toBeGreaterThan(0);
    }
  });
});

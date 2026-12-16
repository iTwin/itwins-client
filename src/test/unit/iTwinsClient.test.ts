/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ITwinsClient } from "../../iTwinsClient";
import type { GetITwinsArgs } from "../../types/ITwinsQueryArgs";

/**
 * Test subclass to expose protected methods for unit testing
 */
class TestableiTwinsClient extends ITwinsClient {
  public testGetHeaders(arg?: GetITwinsArgs) {
    return this.getHeaders(arg);
  }

  public testGetResultModeHeaders(resultMode?: "minimal" | "representation") {
    return (this as any).getResultModeHeaders(resultMode);
  }

  public testGetQueryScopeHeaders(queryScope?: string) {
    return (this as any).getQueryScopeHeaders(queryScope);
  }
}

describe("ITwinsClient - Capability URI Security", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe.each([
    ["getRepositoryResourcesByUri", async (client: ITwinsClient, uri: string) =>
      client.getRepositoryResourcesByUri("Bearer sensitive-token", uri)],
    ["getRepositoryResourceByUri", async (client: ITwinsClient, uri: string) =>
      client.getRepositoryResourceByUri("Bearer sensitive-token", uri)],
    ["getResourceGraphicsByUri", async (client: ITwinsClient, uri: string) =>
      client.getResourceGraphicsByUri("Bearer sensitive-token", uri)],
  ])("%s", (_name, request) => {
    it.each([
      "https://attacker.example/resources",
      "http://127.0.0.1:3000/resources",
    ])("strips authorization from untrusted URI %s", async (uri) => {
      let sentHeaders: Record<string, string | undefined> | undefined;
      globalThis.fetch = async (_input, init) => {
        if (init?.headers && !(init.headers instanceof Headers) && !Array.isArray(init.headers)) {
          sentHeaders = init.headers;
        }
        return new Response(JSON.stringify({ graphics: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      };

      const response = await request(new ITwinsClient(), uri);

      expect(response.status).toBe(200);
      expect(new Headers(sentHeaders).has("authorization")).toBe(false);
    });
  });
});

describe("iTwin list requests", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns the server's counts independently of page size and requested limit", async () => {
    globalThis.fetch = async () => Response.json({ iTwins: [{ id: "one" }] }, {
      headers: { "X-Total-Count": "42", "X-Max-Return": "100" },
    });

    const result = await new ITwinsClient().getITwins("Bearer test", { top: 1, maxReturn: 500 });

    expect(result.data?.iTwins).toHaveLength(1);
    expect(result.responseHeaders).toEqual({ totalCount: 42, maxReturn: 100 });
  });

  it.each([
    ["0", { totalCount: 0 }],
    ["", undefined],
    ["1.5", undefined],
    [null, undefined],
  ] as const)("handles X-Total-Count %s without requiring X-Max-Return", async (value, expected) => {
    const headers = new Headers();
    if (value !== null) headers.set("X-Total-Count", value);
    globalThis.fetch = async () => Response.json({ iTwins: [] }, { headers });

    const result = await new ITwinsClient().getITwins("Bearer test");

    expect(result.status).toBe(200);
    expect(result.responseHeaders).toEqual(expected);
  });

  it.each(["getITwins", "getFavoritesITwins", "getRecentUsedITwins"] as const)(
    "%s separates query parameters from supported headers",
    async (method) => {
      let headers = new Headers();
      let query = new URLSearchParams();
      globalThis.fetch = async (input, init) => {
        headers = new Headers(init?.headers);
        query = new URL(input instanceof Request ? input.url : input).searchParams;
        return Response.json({ iTwins: [] });
      };

      const args = { top: 25, resultMode: "representation", queryScope: "OrganizationAdmin", maxReturn: 500 } as const;
      const client = new ITwinsClient();
      if (method === "getITwins") {
        await client.getITwins("Bearer test", args);
      } else {
        await client[method]("Bearer test", args);
      }

      expect(Object.fromEntries(query)).toEqual({ $top: "25" });
      expect(headers.get("prefer")).toBe("return=representation");
      expect(headers.get("x-itwin-query-scope")).toBe(method === "getITwins" ? "OrganizationAdmin" : null);
      expect(headers.get("x-max-return")).toBe(method === "getITwins" ? "500" : null);
    }
  );
});

describe("ITwinsClient - Header Generation", () => {
  let client: TestableiTwinsClient;

  beforeEach(() => {
    client = new TestableiTwinsClient();
  });

  describe("getResultModeHeaders", () => {
    it("should return minimal by default", () => {
      const headers = client.testGetResultModeHeaders();
      expect(headers).toEqual({ prefer: "return=minimal" });
    });

    it("should return minimal when explicitly specified", () => {
      const headers = client.testGetResultModeHeaders("minimal");
      expect(headers).toEqual({ prefer: "return=minimal" });
    });

    it("should return representation when specified", () => {
      const headers = client.testGetResultModeHeaders("representation");
      expect(headers).toEqual({ prefer: "return=representation" });
    });

    it("should use correct HTTP header name", () => {
      const headers = client.testGetResultModeHeaders("representation");
      expect(headers).toHaveProperty("prefer");
      expect(headers.prefer).toContain("return=");
    });

    it("should format header value correctly", () => {
      const minimalHeaders = client.testGetResultModeHeaders("minimal");
      const representationHeaders = client.testGetResultModeHeaders("representation");

      expect(minimalHeaders.prefer).toBe("return=minimal");
      expect(representationHeaders.prefer).toBe("return=representation");
    });
  });

  describe("getQueryScopeHeaders", () => {
    it("should return memberOfItwin by default", () => {
      const headers = client.testGetQueryScopeHeaders();
      expect(headers).toEqual({ "x-itwin-query-scope": "memberOfItwin" });
    });

    it("should return specified query scope", () => {
      const headers = client.testGetQueryScopeHeaders("all");
      expect(headers).toEqual({ "x-itwin-query-scope": "all" });
    });

    it("should handle different query scope values", () => {
      const scopes = ["memberOfItwin", "all", "OrganizationAdmin"];

      scopes.forEach(scope => {
        const headers = client.testGetQueryScopeHeaders(scope);
        expect(headers["x-itwin-query-scope"]).toBe(scope);
      });
    });

    it("should use correct HTTP header name", () => {
      const headers = client.testGetQueryScopeHeaders("memberOfItwin");
      expect(headers).toHaveProperty("x-itwin-query-scope");
    });

    it("should use x-itwin-query-scope header (iTwin platform standard)", () => {
      const headers = client.testGetQueryScopeHeaders("favoriteItwins");
      expect(Object.keys(headers)).toContain("x-itwin-query-scope");
    });
  });

  describe("getHeaders - Combined Headers", () => {
    it("should combine query scope and result mode headers with defaults", () => {
      const headers = client.testGetHeaders();

      expect(headers).toHaveProperty("x-itwin-query-scope");
      expect(headers).toHaveProperty("prefer");
      expect(headers["x-itwin-query-scope"]).toBe("memberOfItwin");
      expect(headers.prefer).toBe("return=minimal");
    });

    it("should use provided query scope", () => {
      const headers = client.testGetHeaders({
        queryScope: "all"
      });

      expect(headers["x-itwin-query-scope"]).toBe("all");
      expect(headers.prefer).toBe("return=minimal");
    });

    it("should use provided result mode", () => {
      const headers = client.testGetHeaders({
        resultMode: "representation"
      });

      expect(headers["x-itwin-query-scope"]).toBe("memberOfItwin");
      expect(headers.prefer).toBe("return=representation");
    });

    it("should combine both custom values", () => {
      const headers = client.testGetHeaders({
        queryScope: "OrganizationAdmin",
        resultMode: "representation"
      });

      expect(headers["x-itwin-query-scope"]).toBe("OrganizationAdmin");
      expect(headers.prefer).toBe("return=representation");
    });

    it("should handle undefined arg gracefully", () => {
      const headers = client.testGetHeaders(undefined);

      expect(headers["x-itwin-query-scope"]).toBe("memberOfItwin");
      expect(headers.prefer).toBe("return=minimal");
    });

    it("should handle empty object arg", () => {
      const headers = client.testGetHeaders({});

      expect(headers["x-itwin-query-scope"]).toBe("memberOfItwin");
      expect(headers.prefer).toBe("return=minimal");
    });

    it("should preserve other query args without affecting headers", () => {
      const headers = client.testGetHeaders({
        queryScope: "memberOfItwin",
        resultMode: "minimal",
        search: "test",
        top: 10
      });

      // Should only have the header fields
      expect(Object.keys(headers).sort()).toEqual(["prefer", "x-itwin-query-scope", "x-max-return"]);
    });

    it("should return new object each time (not cached)", () => {
      const headers1 = client.testGetHeaders();
      const headers2 = client.testGetHeaders();

      expect(headers1).toEqual(headers2);
      expect(headers1).not.toBe(headers2); // Different object instances
    });

    it("should work with all valid query scopes", () => {
      const queryScopes: Array<"memberOfItwin" | "all" | "OrganizationAdmin"> = [
        "memberOfItwin",
        "all",
        "OrganizationAdmin"
      ];

      queryScopes.forEach(scope => {
        const headers = client.testGetHeaders({ queryScope: scope });
        expect(headers["x-itwin-query-scope"]).toBe(scope);
      });
    });

    it("should work with both result modes", () => {
      const minimalHeaders = client.testGetHeaders({ resultMode: "minimal" });
      const representationHeaders = client.testGetHeaders({ resultMode: "representation" });

      expect(minimalHeaders.prefer).toBe("return=minimal");
      expect(representationHeaders.prefer).toBe("return=representation");
    });
  });

  describe("Header Integration", () => {
    it("should generate headers compatible with iTwin Platform API", () => {
      const headers = client.testGetHeaders({
        queryScope: "all",
        resultMode: "representation"
      });

      // Verify headers match iTwin Platform expectations
      expect(headers["x-itwin-query-scope"]).toBeDefined();
      expect(headers.prefer).toMatch(/^return=(minimal|representation)$/);
    });

    it("should support headers for all iTwins query", () => {
      const headers = client.testGetHeaders({
        queryScope: "all",
        resultMode: "representation"
      });

      expect(headers["x-itwin-query-scope"]).toBe("all");
      expect(headers.prefer).toBe("return=representation");
    });

    it("should support headers for organization admin query", () => {
      const headers = client.testGetHeaders({
        queryScope: "OrganizationAdmin",
        resultMode: "minimal"
      });

      expect(headers["x-itwin-query-scope"]).toBe("OrganizationAdmin");
      expect(headers.prefer).toBe("return=minimal");
    });

    it("should support headers for general iTwin queries", () => {
      const headers = client.testGetHeaders({
        queryScope: "memberOfItwin",
        resultMode: "representation"
      });

      expect(headers["x-itwin-query-scope"]).toBe("memberOfItwin");
      expect(headers.prefer).toBe("return=representation");
    });
  });

  describe("Edge Cases", () => {
    it("should handle null-like values gracefully", () => {
      const headers1 = client.testGetHeaders(undefined);
      const headers2 = client.testGetHeaders({} as any);

      expect(headers1).toEqual(headers2);
    });

    it("should not mutate input arguments", () => {
      const arg: GetITwinsArgs = {
        queryScope: "all",
        resultMode: "representation"
      };

      const argCopy = { ...arg };
      client.testGetHeaders(arg);

      expect(arg).toEqual(argCopy);
    });

    it("should handle extra properties in arg object", () => {
      const headers = client.testGetHeaders({
        queryScope: "memberOfItwin",
        resultMode: "minimal",
        extraProp: "ignored"
      } as any);

      expect(headers).toEqual({
        "x-itwin-query-scope": "memberOfItwin",
        "x-max-return": "1000",
        prefer: "return=minimal"
      });
    });
  });
});

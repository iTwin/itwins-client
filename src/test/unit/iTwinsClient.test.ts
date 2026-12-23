/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { afterEach, beforeEach, describe, expect, expectTypeOf, it } from "vitest";
import { ITwinsClient } from "../../iTwinsClient";
import type { ItwinCreate, ITwinMinimal, ITwinRepresentation, ITwinSubClass, ItwinUpdate } from "../../types/ITwin";
import type { ITwinsGetQueryArg } from "../../types/ITwinsQueryArgs";
import type { ResourceGraphics, ResourceGraphicsQueryArgs } from "../../types/Repository";

/**
 * Test subclass to expose protected methods for unit testing
 */
class TestableiTwinsClient extends ITwinsClient {
  public testGetHeaders(arg?: ITwinsGetQueryArg) {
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

describe("iModel graphics filters", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("restricts filter types without restricting returned graphics types", () => {
    expectTypeOf<ResourceGraphicsQueryArgs["type"]>().toEqualTypeOf<"3DTILES" | "IMODEL+3DTILES" | undefined>();
    expectTypeOf<"VECTORTILES">().not.toExtend<NonNullable<ResourceGraphicsQueryArgs["type"]>>();
    expectTypeOf<ResourceGraphics["type"]>().toEqualTypeOf<string>();
  });

  it.each([
    { arg: undefined, expected: {} },
    { arg: {}, expected: {} },
    { arg: { type: "3DTILES" }, expected: { type: "3DTILES" } },
    { arg: { version: "changeset-1" }, expected: { version: "changeset-1" } },
    { arg: { type: "IMODEL+3DTILES", version: "changeset-1" }, expected: { type: "IMODEL+3DTILES", version: "changeset-1" } },
  ] as const)("sends graphics filters $arg", async ({ arg, expected }) => {
    let url: URL | undefined;
    globalThis.fetch = async (input) => {
      url = new URL(input instanceof Request ? input.url : input);
      return Response.json({ graphics: [{ type: "VECTORTILES", uri: "https://example.com/tiles" }] });
    };

    const result = await new ITwinsClient().getResourceGraphics("Bearer test", "twin", "imodels", "model", arg);

    expect(url?.pathname).toBe("/itwins/twin/repositories/imodels/resources/model/graphics");
    expect(url?.href.endsWith("?")).toBe(false);
    expect(Object.fromEntries(url!.searchParams)).toEqual(expected);
    expect(result.status).toBe(200);
    expect(result.data?.graphics[0].type).toBe("VECTORTILES");
  });
});

describe("iTwin list requests", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("models nullable response and request fields", () => {
    expectTypeOf<Pick<ITwinRepresentation,
      "type" | "iTwinAccountId" | "parentId" | "ianaTimeZone" | "imageName" | "image" |
      "createdBy" | "geographicLocation" | "latitude" | "longitude" | "lastModifiedBy"
    >>().toEqualTypeOf<{
      type: string | null;
      iTwinAccountId?: string | null;
      parentId?: string | null;
      ianaTimeZone?: string | null;
      imageName?: string | null;
      image?: string | null;
      createdBy?: string | null;
      geographicLocation?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      lastModifiedBy?: string | null;
    }>();

    expectTypeOf<ItwinCreate["type"]>().toEqualTypeOf<string | null | undefined>();
    expectTypeOf<ItwinCreate["parentId"]>().toEqualTypeOf<string | null | undefined>();
    expectTypeOf<Omit<ItwinCreate, "type" | "parentId">>().toExtend<ItwinCreate>();
    expectTypeOf<ItwinUpdate["type"]>().toEqualTypeOf<string | null | undefined>();
    expectTypeOf<Pick<ItwinCreate, "geographicLocation" | "latitude" | "longitude" | "ianaTimeZone">>()
      .toEqualTypeOf<Pick<ItwinUpdate, "geographicLocation" | "latitude" | "longitude" | "ianaTimeZone">>();
    expectTypeOf<ItwinCreate["geographicLocation"]>().toEqualTypeOf<string | null | undefined>();
    expectTypeOf<ItwinCreate["ianaTimeZone"]>().toEqualTypeOf<string | null | undefined>();
    expectTypeOf<ItwinCreate["latitude"]>().toEqualTypeOf<number | null | undefined>();
    expectTypeOf<ItwinCreate["longitude"]>().toEqualTypeOf<number | null | undefined>();
  });

  it("accepts known subclasses individually or in readonly arrays", () => {
    expectTypeOf<ITwinsGetQueryArg["subClass"]>()
      .toEqualTypeOf<ITwinSubClass | readonly ITwinSubClass[] | undefined>();
    expectTypeOf<readonly ["Asset", "Project"]>().toExtend<NonNullable<ITwinsGetQueryArg["subClass"]>>();
    expectTypeOf<"Invalid">().not.toExtend<NonNullable<ITwinsGetQueryArg["subClass"]>>();
    expectTypeOf<readonly ["Asset", "Invalid"]>().not.toExtend<NonNullable<ITwinsGetQueryArg["subClass"]>>();
  });

  it("preserves result mode without select and guarantees only id with select", async () => {
    globalThis.fetch = async () => Response.json({ iTwins: [] });
    const client = new ITwinsClient();
    const minimal = await client.getITwins("Bearer test");
    const full = await client.getITwins("Bearer test", { resultMode: "representation" });
    const selected = await client.getFavoritesITwins("Bearer test", {
      resultMode: "representation",
      select: "displayName,createdDateTime" as const,
    });
    const options: ITwinsGetQueryArg = { select: "displayName" };
    const dynamic = await client.getRecentUsedITwins("Bearer test", options);

    expectTypeOf(minimal.data!.iTwins).toEqualTypeOf<ITwinMinimal[]>();
    expectTypeOf(full.data!.iTwins).toEqualTypeOf<ITwinRepresentation[]>();
    expectTypeOf(selected.data!.iTwins).toExtend<{ id: string }[]>();
    expectTypeOf(selected.data!.iTwins).not.toExtend<{ displayName: string }[]>();
    expectTypeOf(dynamic.data!.iTwins).toExtend<{ id: string }[]>();
    expectTypeOf(dynamic.data!.iTwins).not.toExtend<{ displayName: string }[]>();
  });

  it("omits X-Max-Return and exposes the server's default when no limit is requested", async () => {
    let sentHeaders: Headers | undefined;
    globalThis.fetch = async (_input, init) => {
      sentHeaders = new Headers(init?.headers);
      return Response.json({ iTwins: [] }, {
        headers: { "X-Total-Count": "0", "X-Max-Return": "250" },
      });
    };

    const result = await new ITwinsClient().getITwins("Bearer test");

    expect(sentHeaders?.has("X-Max-Return")).toBe(false);
    expect(result.responseHeaders).toEqual({ totalCount: 0, maxReturn: 250 });
  });

  it("returns the server's counts independently of page size and requested limit", async () => {
    globalThis.fetch = async () => Response.json({ iTwins: [{ id: "one" }] }, {
      headers: { "X-Total-Count": "42", "X-Max-Return": "100" },
    });

    const result = await new ITwinsClient().getITwins("Bearer test", { top: 1, maxReturn: 500 });

    expect(result.data?.iTwins).toHaveLength(1);
    expect(result.responseHeaders).toEqual({ totalCount: 42, maxReturn: 100 });
  });

  describe.each(["getITwins", "getFavoritesITwins", "getRecentUsedITwins"] as const)("%s paging metadata", (method) => {
    it.each([
      ["", "250", { maxReturn: 250 }],
      ["1.5", "250", { maxReturn: 250 }],
      [null, "250", { maxReturn: 250 }],
      ["1", null, { totalCount: 1 }],
      ["1", "invalid", { totalCount: 1 }],
      ["0", "0", { totalCount: 0 }],
      [null, null, {}],
    ] as const)("returns valid headers independently for count %s and limit %s", async (count, limit, expected) => {
      const headers = new Headers();
      if (count !== null) headers.set("X-Total-Count", count);
      if (limit !== null) headers.set("X-Max-Return", limit);
      globalThis.fetch = async () => Response.json({ iTwins: [] }, { headers });

      const result = await new ITwinsClient()[method]("Bearer test");

      expect(result.status).toBe(200);
      expect(result.responseHeaders).toEqual(expected);
    });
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

      await new ITwinsClient()[method]("Bearer test", {
        subClass: ["Asset", "Project"] as const,
        top: 25,
        resultMode: "representation",
        queryScope: "OrganizationAdmin",
        maxReturn: 500,
        filter: "status eq 'Active'",
        orderby: "displayName asc",
        select: "id,displayName",
      });

      expect(Object.fromEntries(query)).toEqual({
        subClass: "Asset,Project",
        $top: "25",
        $filter: "status eq 'Active'",
        $orderby: "displayName asc",
        $select: "id,displayName",
      });
      expect(headers.get("prefer")).toBe("return=representation");
      expect(headers.get("x-itwin-query-scope")).toBe("OrganizationAdmin");
      expect(headers.get("x-max-return")).toBe("500");
    }
  );

  it.each([
    ["Asset", "Asset"],
    [[], ""],
  ] as const)("serializes subclass %s as %s", async (subClass, expected) => {
    let query = new URLSearchParams();
    globalThis.fetch = async (input) => {
      query = new URL(input instanceof Request ? input.url : input).searchParams;
      return Response.json({ iTwins: [] });
    };

    await new ITwinsClient().getITwins("Bearer test", { subClass });

    expect(query.get("subClass")).toBe(expected);
  });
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
      expect(Object.keys(headers).sort()).toEqual(["prefer", "x-itwin-query-scope"]);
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
      const arg: ITwinsGetQueryArg = {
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
        prefer: "return=minimal"
      });
    });
  });
});

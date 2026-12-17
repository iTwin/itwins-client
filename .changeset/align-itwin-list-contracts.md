---
"@itwin/itwins-client": major
---

Filter iModel graphics and read total counts for iTwin queries

**What's new**

- Filter iModel graphics with `getResourceGraphics` using `type: "3DTILES"` or `type: "IMODEL+3DTILES"`. Use `version` to request a specific iModel changeset.
- Graphics responses can include `IMODEL+3DTILES` and `VECTORTILES`. `VECTORTILES` is a response value, not a valid `type` filter.
- Use `filter`, `orderby`, `select`, and `maxReturn` with `getITwins`, `getFavoritesITwins`, and `getRecentUsedITwins`.
- Read `responseHeaders?.totalCount` (`X-Total-Count`) to see how many iTwins matched across all pages. `top` limits the page size, while `responseHeaders?.maxReturn` (`X-Max-Return`) caps the total. Omit `maxReturn` to use the server's default.
- Find `ArcGISSceneServer` repositories under `GeographicInformationSystem`, and `Assets` and `Networks` under the new `OperationalData` repository class.
- Specify an optional `type` when creating a repository resource.

**Upgrading from v3**

These changes fix two bugs in the v3 TypeScript definitions. The API behavior has not changed, but code that compiled in v3 may need updates.

BREAKING CHANGE: `ItwinUpdate` previously allowed `parentId` and `dataCenterLocation`, even though the API rejects attempts to update either field with HTTP 422. Remove both fields from update requests.

BREAKING CHANGE: When you used `select`, v3 treated fields such as `displayName` as required even when the API omitted them. This could cause runtime errors. In v4, only `id` is guaranteed with `select`, even in representation mode. Request the fields you need and check them before use.

```ts
// Before
await client.updateItwin(token, id, { displayName, parentId });
const result = await client.getITwins(token, { select: "status" });
result.data?.iTwins.forEach(twin => console.log(twin.displayName));

// After
await client.updateItwin(token, id, { displayName });
const page = await client.getITwins(token, { select: "status,displayName" });
page.data?.iTwins.forEach(twin => console.log(twin.displayName ?? twin.id));
```

See [Migrating from v3 to v4](https://github.com/iTwin/itwins-client/blob/main/MIGRATION-GUIDE-v3-to-v4.md) for examples.

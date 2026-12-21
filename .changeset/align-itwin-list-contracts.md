---
"@itwin/itwins-client": major
---

Filter iModel graphics and read total counts for iTwin queries

**What's new**

- Filter iModel graphics with `getResourceGraphics` using `type: "3DTILES"` or `type: "IMODEL+3DTILES"`. Use `version` to request a specific iModel changeset.
- Graphics responses can include `IMODEL+3DTILES` and `VECTORTILES`. `VECTORTILES` is a response value, not a valid `type` filter.
- Use `filter`, `orderby`, `select`, and `maxReturn` with `getITwins`, `getFavoritesITwins`, and `getRecentUsedITwins`.
- Query multiple iTwin subclasses using an array, such as `subClass: ["Asset", "Project"]`. For a separately declared array, use `const subClasses = ["Asset", "Project"] as const`.
- Omit `type` or set `type` or `parentId` to `null` when creating an iTwin.
- Clear `type`, `ianaTimeZone`, `geographicLocation`, `latitude`, or `longitude` by setting it to `null` in an iTwin update.
- Read `responseHeaders?.totalCount` (`X-Total-Count`) to see how many iTwins matched across all pages. `top` limits the page size, while `responseHeaders?.maxReturn` (`X-Max-Return`) caps the total. Each header is available independently when present and valid. Omit `maxReturn` to use the server's default.
- Find `ArcGISSceneServer` repositories under `GeographicInformationSystem`, and `Assets` and `Networks` under the new `OperationalData` repository class.
- Specify an optional `type` when creating a repository resource.

**Upgrading from v3**

These changes fix bugs in the v3 TypeScript definitions. The API behavior has not changed, but code that compiled in v3 may need updates.

BREAKING CHANGE: `ItwinUpdate` previously allowed `class`, `subClass`, `parentId`, and `dataCenterLocation`, even though the API rejects attempts to update them with HTTP 422. Remove these fields from update requests.

BREAKING CHANGE: When you used `select`, v3 treated fields such as `displayName` as required even when the API omitted them. This could cause runtime errors. In v4, only `id` is guaranteed with `select`, even in representation mode. Request the fields you need and check them before use.

Options annotated as `ITwinsGetQueryArg` may include `select`, so their response fields other than `id` are also optional. If you do not use `select`, let TypeScript infer the options type.

BREAKING CHANGE: iTwin response fields that the API can return as `null` now include `null` in their types. Check nullable values before using them, for example `iTwin.type?.toUpperCase() ?? "Unknown"`.

```ts
// Before
await client.updateItwin(token, id, { displayName, class: "Thing", subClass: "Asset", parentId });
const result = await client.getITwins(token, { select: "status" });
result.data?.iTwins.forEach(twin => console.log(twin.displayName));
const type = iTwin.type.toUpperCase();

// After
await client.updateItwin(token, id, { displayName });
const page = await client.getITwins(token, { select: "status,displayName" });
page.data?.iTwins.forEach(twin => console.log(twin.displayName ?? twin.id));
const type = iTwin.type?.toUpperCase() ?? "Unknown";
```

See [Migrating from v3 to v4](https://github.com/iTwin/itwins-client/blob/main/MIGRATION-GUIDE-v3-to-v4.md) for examples.

# Migration Guide: iTwins Client v3.x.x to v4.x.x

This guide covers the breaking changes to iTwin update requests and response types introduced in iTwins Client v4.x.x.

## Table of Contents

- [Overview](#overview)
- [What Changed](#what-changed)
- [Who Needs to Update Code](#who-needs-to-update-code)
- [Required Code Changes](#required-code-changes)
- [Migration Examples](#migration-examples)
- [Migration Checklist](#migration-checklist)

## Overview

Version 4.0 fixes bugs in the v3.x.x TypeScript definitions. The API behavior has not changed, but the corrected types may cause compile errors in code that previously compiled.

## What Changed

### iTwin Update Type

In v3.x.x, `ItwinUpdate` allowed `class`, `subClass`, `parentId`, and `dataCenterLocation` because it included every property from `ItwinCreate`. The API rejects attempts to update these fields with HTTP 422.

```typescript
type ItwinUpdate = Partial<ItwinCreate>;
```

In v4.x.x, `ItwinUpdate` excludes these read-only properties:

```typescript
type ItwinUpdate = Partial<Omit<ItwinCreate, "class" | "subClass" | "dataCenterLocation" | "parentId">>;
```

**Source**: [src/types/ITwin.ts](src/types/ITwin.ts)

### iTwin List Response Types

In v3.x.x, `getITwins` used only `resultMode` to determine the response type. For example, `iTwin.displayName.toUpperCase()` compiled even with `select: "id"`, but failed at runtime because the API omitted `displayName`.

In v4.x.x, `getITwins`, `getFavoritesITwins`, and `getRecentUsedITwins` follow the same rules:

| Query Options | Inferred iTwin Type |
| --- | --- |
| No `select`, with `resultMode` omitted or set to `"minimal"` | `ITwinMinimal` |
| No `select`, with `resultMode` set to `"representation"` | `ITwinRepresentation` |
| `select` specified, regardless of `resultMode` | `id` is required. All other properties are optional. |

The API always returns `id` when you use `select`. TypeScript does not parse the comma-separated list of fields, so even fields you explicitly request are optional in the response type.

**Source**: [src/types/ITwinsQueryArgs.ts](src/types/ITwinsQueryArgs.ts)

### Nullable iTwin Response Fields

The API can return `null` for `type`, `iTwinAccountId`, `parentId`, `ianaTimeZone`, `imageName`, `image`, `createdBy`, `geographicLocation`, `latitude`, `longitude`, and `lastModifiedBy`. Their response types now include `null`. Check for null before using these values:

```typescript
const type = iTwin.type?.toUpperCase() ?? "Unknown";
```

The create and update types also accept `null` for `ianaTimeZone`, `geographicLocation`, `latitude`, and `longitude`. On update, setting one of these fields or `type` to `null` clears its value. On create, `type` may be omitted or set to `null`, and `parentId` may be set to `null`. The service can assign a default parent when `parentId` is null.

## Who Needs to Update Code

Review your v3.x.x code if you:

- Pass `class`, `subClass`, `parentId`, `dataCenterLocation`, or an entire create request to `updateItwin`
- Read properties other than `id` without checking for missing values when using `select`
- Use nullable iTwin response fields without checking for `null`
- Annotate a list response as a complete minimal or representation page when the query may include `select`

## Required Code Changes

### 1. Pass Only Writable Properties to `updateItwin`

Before:

```typescript
const update: ItwinUpdate = { displayName, class: "Thing", subClass: "Asset", parentId, dataCenterLocation };
await client.updateItwin(token, iTwinId, update);
```

After:

```typescript
const update: ItwinUpdate = { displayName };
await client.updateItwin(token, iTwinId, update);
```

The client sends the object you supply. If you reuse an existing object, TypeScript may allow additional properties through. Use the hierarchy API to change the parent. You cannot change the data center through `updateItwin`.

### 2. Request the Fields You Read

Before:

```typescript
const response = await client.getITwins(token, {
  resultMode: "representation",
  select: "status",
});

response.data?.iTwins.forEach((iTwin) => console.log(iTwin.displayName));
```

After:

```typescript
const response = await client.getITwins(token, {
  resultMode: "representation",
  select: "status,displayName",
});

response.data?.iTwins.forEach((iTwin) => console.log(iTwin.displayName ?? iTwin.id));
```

Setting `resultMode` to `"representation"` does not override `select`. If you need the full representation, omit `select`.

## Migration Examples

### Reusing Query Options

An explicit `ITwinsGetQueryArg` annotation tells TypeScript that `select` might be present, even if the object only contains `top`. If you do not use `select`, let TypeScript infer the options and response types.

Before:

```typescript
const options: ITwinsGetQueryArg = { top: 10 };
const response = await client.getITwins(token, options);
response.data?.iTwins.forEach((iTwin) => console.log(iTwin.displayName.toUpperCase()));
```

After:

```typescript
const options = { top: 10 };
const response = await client.getITwins(token, options);
response.data?.iTwins.forEach((iTwin) => console.log(iTwin.displayName.toUpperCase()));
```

The request is the same in both examples. In the second example, TypeScript can determine that `select` is absent and infer `ITwinMinimal` for each result.

## Migration Checklist

- Remove `class`, `subClass`, `parentId`, and `dataCenterLocation` from iTwin update requests
- Check that each `select` includes the fields your application reads
- Handle optional properties when a query may include `select`
- Handle `null` in nullable iTwin response fields
- Review explicit query and response type annotations

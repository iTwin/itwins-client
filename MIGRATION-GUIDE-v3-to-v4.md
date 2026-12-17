# Migration Guide: iTwins Client v3.x.x to v4.x.x

This guide covers the breaking changes to iTwin update requests and list response types introduced in iTwins Client v4.x.x.

## Table of Contents

- [Overview](#overview)
- [What Changed](#what-changed)
- [Who Needs to Update Code](#who-needs-to-update-code)
- [Required Code Changes](#required-code-changes)
- [Migration Examples](#migration-examples)
- [Migration Checklist](#migration-checklist)

## Overview

Version 4.0 fixes two bugs in the v3.x.x TypeScript definitions. The API behavior has not changed, but the corrected types may cause compile errors in code that previously compiled.

## What Changed

### iTwin Update Type

In v3.x.x, `ItwinUpdate` allowed `parentId` and `dataCenterLocation` because it included every property from `ItwinCreate`. The API rejects attempts to update either field with HTTP 422.

```typescript
type ItwinUpdate = Partial<ItwinCreate>;
```

In v4.x.x, `ItwinUpdate` excludes the two properties the API does not allow you to update:

```typescript
type ItwinUpdate = Partial<Omit<ItwinCreate, "dataCenterLocation" | "parentId">>;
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

## Who Needs to Update Code

Review your v3.x.x code if you:

- Pass `parentId`, `dataCenterLocation`, or an entire create request to `updateItwin`
- Read properties other than `id` without checking for missing values when using `select`
- Annotate a list response as a complete minimal or representation page when the query may include `select`

## Required Code Changes

### 1. Pass Only Writable Properties to `updateItwin`

Before:

```typescript
const update: ItwinUpdate = { displayName, parentId, dataCenterLocation };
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

- Remove `parentId` and `dataCenterLocation` from iTwin update requests
- Check that each `select` includes the fields your application reads
- Handle optional properties when a query may include `select`
- Review explicit query and response type annotations

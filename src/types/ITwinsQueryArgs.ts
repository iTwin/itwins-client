/*---------------------------------------------------------------------------------------------
* Copyright (c) Bentley Systems, Incorporated. All rights reserved.
* See LICENSE.md in the project root for license terms and full copyright notice.
*--------------------------------------------------------------------------------------------*/
import type { BentleyAPIResponse, ODataQueryParams, ResultMode } from "./CommonApiTypes.js";
import type { ITwinRepresentation, ITwinSubClass, MultiITwinMinimalResponse, MultiITwinRepresentationResponse } from "./ITwin.js";
import type { Links } from "./links.js";

/**
 * Base set of query arguments for iTwins API operations
 */
export interface ITwinsQueryArg extends ITwinsQueryArgsApi {
  /** One iTwin subclass or an array of subclasses, such as ["Asset", "Project"]. */
  subClass?: ITwinSubClass | readonly ITwinSubClass[];
  status?: string;
  type?: string;
  /** Omit when using `status` or filtering by status. The service rejects even `false` in that case. */
  includeInactive?: boolean;
  displayName?: string;
  // eslint-disable-next-line id-denylist
  number?: string;
  parentId?: string;
  iTwinAccountId?: string;
}

/**
 * API-level query arguments for iTwins operations.
 *
 * These parameters control paging, search, result mode, scope, and the total result limit.
 *
 * @public
 */
export interface ITwinsQueryArgsApi extends Pick<ODataQueryParams, "search" | "skip" | "top">, ITwinsGetHeaderArgs {}

/** Request headers shared by all iTwin list operations. */
export interface ITwinsGetHeaderArgs {
  /** Controls the level of detail in the response (minimal or representation) */
  resultMode?: ResultMode;
  /** Limits the scope of the query (memberOfItwin, all, OrganizationAdmin) */
  queryScope?: ITwinQueryScope;
  /**
   * Maximum number of iTwins across all pages, unlike `$top`, which limits a single page.
   * Specify an integer from 1 to 10,000 or omit it to use the server's configured default.
   * Setting a lower value can improve query performance.
   */
  maxReturn?: number;
}

/** Paging metadata parsed independently from headers that are available and valid. */
export interface ITwinsGetResponseHeader {
  /** Matching iTwins across all pages, capped by maxReturn regardless of $top. */
  totalCount?: number;
  /** Effective limit reported by the server, including when no limit was requested. */
  maxReturn?: number;
}

/**
 * Options shared by getITwins, favorites, and recently used iTwins.
 *
 * Combines the base iTwins query arguments with advanced OData filtering, ordering, and field selection.
 * When using `select`, only `id` and the requested fields are returned, regardless of result mode.
 */
export type ITwinsGetQueryArg = ITwinsQueryArg & Pick<ODataQueryParams, "filter" | "orderby" | "select">;

/** With `select`, only `id` is guaranteed, regardless of result mode. */
interface SelectedPage {
  iTwins: (Pick<ITwinRepresentation, "id"> & Partial<ITwinRepresentation>)[];
  // eslint-disable-next-line @typescript-eslint/naming-convention
  _links: Links;
}

/** All three list methods return the same paging headers and a page shaped by the request. */
export type ITwinsListResponse<T extends ITwinsGetQueryArg> = BentleyAPIResponse<
  T extends ITwinsGetQueryArg & { select?: undefined }
    ? T["resultMode"] extends "representation"
      ? MultiITwinRepresentationResponse
      : MultiITwinMinimalResponse
    : SelectedPage,
  ITwinsGetResponseHeader
>;

/**
 * Optional query scope. MemberOfITwin is the default. This is used to expand the scope of the query to all iTwins you have access to, not just ones that you are a member of, which only applies to organization administrators.
 */
export type ITwinQueryScope = "memberOfItwin" | "all" | "OrganizationAdmin";

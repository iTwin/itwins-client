/*---------------------------------------------------------------------------------------------
* Copyright (c) Bentley Systems, Incorporated. All rights reserved.
* See LICENSE.md in the project root for license terms and full copyright notice.
*--------------------------------------------------------------------------------------------*/
import type { ODataQueryParams, ResultMode } from "./CommonApiTypes.js";
import type { ITwinSubClass } from "./ITwin.js";

/**
 * Base set of query arguments for iTwins API operations
 */
export interface ITwinsQueryArg extends ITwinsQueryArgsApi {
  subClass?: ITwinSubClass;
  status?: string;
  type?: string;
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
 * These parameters control paging and search.
 *
 * @public
 */
export type ITwinsQueryArgsApi = Pick<ODataQueryParams, "search" | "skip" | "top">;

/** Request headers shared by all iTwin list operations. */
export interface ITwinsBaseHeaderArgs {
  /** Controls the level of detail in the response (minimal or representation) */
  resultMode?: ResultMode;
}

/** Request headers supported by getITwins. */
export interface ITwinsGetHeaderArgs extends ITwinsBaseHeaderArgs {
  /** Limits the scope of the query (memberOfItwin, all, OrganizationAdmin) */
  queryScope?: ITwinQueryScope;
  /** The maximum number of iTwins that will be returned from the query */
  maxReturn?: MaxReturn;
}

/** Paging metadata returned by getITwins. */
export type ITwinsGetResponseHeader = Pick<ITwinsGetHeaderArgs, "maxReturn"> & {
  /** Matching iTwins across all pages, capped by maxReturn regardless of $top. */
  totalCount: number;
};

/**
 * Extended query arguments for iTwins GET operations with additional OData query capabilities.
 *
 * Combines the base iTwins query arguments with advanced OData filtering, ordering, and field selection.
 */
export type ITwinsGetQueryArg = ITwinsQueryArg & Pick<ODataQueryParams, "filter" | "orderby" | "select">;

/** Options for favorites and recently used iTwins. */
export type ITwinsBaseArgs = ITwinsQueryArg & ITwinsBaseHeaderArgs;

/** Options for getITwins. */
export type GetITwinsArgs = ITwinsGetQueryArg & ITwinsGetHeaderArgs;

/**
 * Optional query scope. MemberOfITwin is the default. This is used to expand the scope of the query to all iTwins you have access to, not just ones that you are a member of, which only applies to organization administrators.
 */
export type ITwinQueryScope = "memberOfItwin" | "all" | "OrganizationAdmin";

/**
  * The maximum number of iTwins that will be returned from the query. The default value is 1000 but you can set this to any number between 1 and 10,000.
  * Setting a lower value can improve query performance. Do not confuse this with $top. $top controls the size of a single page.
  * MaxReturn controls the total count returned from all pages combined.
 */
export type MaxReturn = number;

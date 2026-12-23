/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
/** @packageDocumentation
 * @module iTwinsClient
 */

import type { AccessToken } from "@itwin/core-bentley";
import { BaseITwinsApiClient } from "./BaseITwinsApiClient.js";
import type {
  BentleyAPIResponse,
  ODataQueryParams,
  ResultMode,
} from "./types/CommonApiTypes.js";
import type {
  ItwinCreate,
  ITwinMinimalResponse,
  ITwinRepresentationResponse,
  ItwinUpdate,
} from "./types/ITwin.js";
import type {
  ITwinExportMultiResponse,
  ITwinExportRequestInfo,
  ITwinExportSingleResponse,
} from "./types/ITwinExport.js";
import type { ITwinImageResponse } from "./types/ITwinImage.js";
import type {
  ITwinQueryScope,
  ITwinsGetHeaderArgs,
  ITwinsGetQueryArg,
  ITwinsGetResponseHeader,
  ITwinsListResponse,
} from "./types/ITwinsQueryArgs.js";
import type {
  GetMultiRepositoryResourceMinimalResponse,
  GetMultiRepositoryResourceRepresentationResponse,
  GetRepositoryResourceMinimalResponse,
  GetRepositoryResourceRepresentationResponse,
  MultiRepositoriesResponse,
  NewRepositoryConfig,
  PostRepositoryResourceResponse,
  Repository,
  ResourceGraphicsQueryArgs,
  ResourceGraphicsResponse,
  SingleRepositoryResponse,
} from "./types/Repository.js";

/** Read decimal counts without treating missing or empty headers as zero. */
function parseCount(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value)) return undefined;
  const count = Number(value);
  return Number.isSafeInteger(count) ? count : undefined;
}

/** Parse the paging metadata exposed by the iTwins query. */
function parseITwinsHeaders(headers: Headers): ITwinsGetResponseHeader {
  const totalCount = parseCount(headers.get("X-Total-Count"));
  const maxReturn = parseCount(headers.get("X-Max-Return"));
  return {
    ...(totalCount === undefined ? {} : { totalCount }),
    ...(maxReturn === undefined || maxReturn === 0 ? {} : { maxReturn }),
  };
}

/** Client API to access the iTwins service.
 * @beta
 */
export class ITwinsClient extends BaseITwinsApiClient {
  constructor(url?: string, maxRedirects?: number) {
    super(url, maxRedirects);
  }

  /** Get a list of iTwin exports for the current user
   * @param accessToken The client access token string
   * @returns Promise that resolves with an array of export operations
   */
  public async getExports(
    accessToken: AccessToken
  ): Promise<BentleyAPIResponse<ITwinExportMultiResponse>> {
    const url = `${this._baseUrl}/exports`;
    return this.sendGenericAPIRequest(accessToken, "GET", url);
  }

  /** Get details of a specific iTwin export operation
   * @param accessToken The client access token string
   * @param id The id of the export operation to retrieve
   * @returns Promise that resolves with the export operation details
   */
  public async getExport(
    accessToken: AccessToken,
    id: string
  ): Promise<BentleyAPIResponse<ITwinExportSingleResponse>> {
    const url = `${this._baseUrl}/exports/${id}`;
    return this.sendGenericAPIRequest(accessToken, "GET", url);
  }

  /**
   * Create a new iTwin export
   * @param accessToken The client access token string
   * @param args Export query arguments including scope, filters, and output format
   * @returns Export response with operation details
   */
  public async createExport(
    accessToken: AccessToken,
    args: ITwinExportRequestInfo
  ): Promise<BentleyAPIResponse<ITwinExportSingleResponse>> {
    const url = `${this._baseUrl}/exports`;
    return this.sendGenericAPIRequest(
      accessToken,
      "POST",
      url,
      args,
      undefined
    );
  }

  /** Get favorites iTwins accessible to the user
   * @param accessToken The client access token string
   * @param arg Optional filters, paging, result mode, query scope, and maximum return count
   * @returns A page of favorites with responseHeaders.totalCount when available
   * @example
   * ```typescript
   * // Minimal favorites
   * const minimal = await client.getFavoritesITwins(token, { resultMode: "minimal" });
   *
   * // Full favorites
   * const detailed = await client.getFavoritesITwins(token, { resultMode: "representation" });
   *
   * // Defaults to minimal. The count includes matches beyond the first page.
   * const favorites = await client.getFavoritesITwins(token, {
   *   queryScope: "all", filter: "status eq 'Active'", orderby: "displayName asc", top: 10,
   * });
   * const total = favorites.responseHeaders?.totalCount;
   * ```
   */
  public async getFavoritesITwins<T extends ITwinsGetQueryArg = ITwinsGetHeaderArgs>(
    accessToken: AccessToken,
    arg?: T
  ): Promise<ITwinsListResponse<T>> {
    const headers = this.getHeaders(arg);
    const url = `${this._baseUrl}/favorites/?${this.getQueryStringArg(
      ITwinsClient.iTwinsQueryParamMapping,
      arg ?? {}
    )}`;

    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      headers,
      false,
      parseITwinsHeaders
    );
  }

  /** Add the specified iTwin to the user's favorites list
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin to add to favorites
   * @returns Promise that resolves when the iTwin is successfully added to favorites
   */
  public async addITwinToFavorites(
    accessToken: AccessToken,
    iTwinId?: string
  ): Promise<BentleyAPIResponse<undefined>> {
    const url = `${this._baseUrl}/favorites/${iTwinId}`;
    return this.sendGenericAPIRequest(accessToken, "POST", url);
  }

  /** Remove the specified iTwin from the user's favorites list
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin to remove from favorites
   * @returns Promise that resolves when the iTwin is successfully removed from favorites
   */
  public async removeITwinFromFavorites(
    accessToken: AccessToken,
    iTwinId?: string
  ): Promise<BentleyAPIResponse<undefined>> {
    const url = `${this._baseUrl}/favorites/${iTwinId}`;
    return this.sendGenericAPIRequest(accessToken, "DELETE", url);
  }

  /** Upload an image to the specified iTwin
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin to upload the image to
   * @param imageBlob The image file as a Blob (must be PNG or JPEG)
   * @param contentType The content type of the image ("image/png" | "image/jpeg")
   * @returns Promise that resolves with the uploaded image details including URLs for small and large versions
   */
  public async uploadITwinImage(
    accessToken: AccessToken,
    iTwinId: string,
    imageBlob: Blob,
    contentType: "image/png" | "image/jpeg"
  ): Promise<BentleyAPIResponse<ITwinImageResponse>> {
    const url = `${this._baseUrl}/${iTwinId}/image`;
    return this.sendGenericAPIRequest(accessToken, "PUT", url, imageBlob, {
      contentType,
    });
  }

  /** Get the image associated with the specified iTwin
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin to retrieve the image from
   * @returns Promise that resolves with the image details including URLs for small and large versions
   */
  public async getITwinImage(
    accessToken: AccessToken,
    iTwinId: string
  ): Promise<BentleyAPIResponse<ITwinImageResponse>> {
    const url = `${this._baseUrl}/${iTwinId}/image`;
    return this.sendGenericAPIRequest(accessToken, "GET", url);
  }

  /** Delete the image associated with the specified iTwin
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin to delete the image from
   * @returns Promise that resolves when the image is successfully deleted
   */
  public async deleteITwinImage(
    accessToken: AccessToken,
    iTwinId: string
  ): Promise<BentleyAPIResponse<undefined>> {
    const url = `${this._baseUrl}/${iTwinId}/image`;
    return this.sendGenericAPIRequest(accessToken, "DELETE", url);
  }

  /** Add the specified iTwin to the user's recently used list
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin to add to the recently used list
   * @returns Promise that resolves when the iTwin is successfully added to the recently used list
   */
  public async addITwinToMyRecents(
    accessToken: AccessToken,
    iTwinId: string
  ): Promise<BentleyAPIResponse<undefined>> {
    const url = `${this._baseUrl}/recents/${iTwinId}`;
    return this.sendGenericAPIRequest(accessToken, "POST", url);
  }

  /** Get recently used iTwins for the current user
   *
   * Retrieves a list of recently used iTwins for the calling user. A user can only have 25 recently used iTwins.
   * The most recently used iTwin is first unless `orderby` specifies another order.
   *
   * iTwins with status=Inactive are not returned by default. This improves query performance and reduces clutter
   * in user interfaces by filtering out unused iTwins. You should still provide a way for users to see their
   * Inactive iTwins if they request them. In the API, you can do this by setting the status parameter or by
   * using the includeInactive parameter, but not both.
   *
   * @param accessToken The client access token string
   * @param arg Optional filters, paging, result mode, query scope, and maximum return count
   * @returns Recently used iTwins (maximum 25) with responseHeaders.totalCount when available
   * @example
   * ```typescript
   * // Minimal recently used iTwins
   * const minimal = await client.getRecentUsedITwins(token, { resultMode: "minimal" });
   *
   * // Full recently used iTwins
   * const detailed = await client.getRecentUsedITwins(token, { resultMode: "representation" });
   *
   * // Defaults to minimal. Request the five most recent iTwins and cap the total at 20.
   * const recents = await client.getRecentUsedITwins(token, { select: "id,displayName", top: 5, maxReturn: 20 });
   * const total = recents.responseHeaders?.totalCount;
   * ```
   */
  public async getRecentUsedITwins<T extends ITwinsGetQueryArg = ITwinsGetHeaderArgs>(
    accessToken: AccessToken,
    arg?: T
  ): Promise<ITwinsListResponse<T>> {
    const headers = this.getHeaders(arg);
    let url = `${this._baseUrl}/recents`;
    const query = this.getQueryStringArg(
      ITwinsClient.iTwinsQueryParamMapping,
      arg ?? {}
    );
    if (query !== "") url += `?${query}`;
    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      headers,
      false,
      parseITwinsHeaders
    );
  }

  /** Get global repositories accessible to user with optional filtering
   * @param accessToken The client access token string
   * @param arg Optional query arguments for repository class and subClass identifiers. If subClass is specified, class is also required.
   * @returns Promise that resolves with an array of global repositories, may be empty
   * @beta
   */
  public async getGlobalRepositories(
    accessToken: AccessToken,
    arg?:
      | { class: Repository["class"] }
      | { class: Repository["class"]; subClass: Repository["subClass"] }
  ): Promise<BentleyAPIResponse<MultiRepositoriesResponse>> {
    let url = `${this._baseUrl}/repositories`;
    const query = this.getQueryStringArg(ITwinsClient.repositoryParamMapping, arg);
    if (query !== "") {
      url += `?${query}`;
    }

    return this.sendGenericAPIRequest(accessToken, "GET", url);
  }

  /** Get a specific global repository by ID
   * @param accessToken The client access token string
   * @param repositoryId The id of the global repository
   * @returns Promise that resolves with the global repository details
   * @beta
   */
  public async getGlobalRepository(
    accessToken: AccessToken,
    repositoryId: string
  ): Promise<BentleyAPIResponse<SingleRepositoryResponse>> {
    const url = `${this._baseUrl}/repositories/${repositoryId}`;
    return this.sendGenericAPIRequest(accessToken, "GET", url);
  }

  /** Get a specific global repository resource by ID
   * @param accessToken The client access token string for authorization
   * @param repositoryId The id of the global repository containing the resource
   * @param resourceId The unique id of the global repository resource to retrieve
   * @param resultMode Optional result mode controlling the level of detail returned (minimal or representation)
   * @returns Promise that resolves with the global repository resource details in the requested format
   * @example
   * ```typescript
   * // Returns GetRepositoryResourceMinimalResponse
   * const minimal = await client.getGlobalRepositoryResource(token, "1234", "3954", "minimal");
   *
   * // Returns GetRepositoryResourceRepresentationResponse
   * const detailed = await client.getGlobalRepositoryResource(token, "1234", "3954", "representation");
   *
   * // Defaults to minimal when no resultMode specified
   * const defaultResult = await client.getGlobalRepositoryResource(token, "1234", "3954");
   * ```
   * @beta
   */
  public async getGlobalRepositoryResource<T extends ResultMode = "minimal">(
    accessToken: AccessToken,
    repositoryId: string,
    resourceId: string,
    resultMode?: T
  ): Promise<
    BentleyAPIResponse<T extends "representation"
      ? GetRepositoryResourceRepresentationResponse
      : GetRepositoryResourceMinimalResponse>
  > {
    const headers = this.getResultModeHeaders(resultMode);
    const url = `${this._baseUrl}/repositories/${repositoryId}/resources/${resourceId}`;
    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      headers,
      true
    );
  }

  /** Get multiple global repository resources with optional filtering and pagination
   * @param accessToken The client access token string for authorization
   * @param repositoryId The id of the global repository containing the resources
   * @param args Optional query parameters for search, pagination (skip, top)
   * @param resultMode Optional result mode controlling the level of detail returned (minimal or representation)
   * @returns Promise that resolves with an array of global repository resources in the requested format
   * @example
   * ```typescript
   * // Returns GetMultiRepositoryResourceMinimalResponse
   * const minimal = await client.getGlobalRepositoryResources(token, "cesium", undefined, "minimal");
   *
   * // Returns GetMultiRepositoryResourceRepresentationResponse
   * const detailed = await client.getGlobalRepositoryResources(token, "cesium", { top: 10 }, "representation");
   *
   * // Defaults to minimal when no resultMode specified
   * const defaultResult = await client.getGlobalRepositoryResources(token, "cesium");
   * ```
   * @beta
   */
  public async getGlobalRepositoryResources<T extends ResultMode = "minimal">(
    accessToken: AccessToken,
    repositoryId: string,
    args?: Pick<ODataQueryParams, "search" | "skip" | "top">,
    resultMode?: T
  ): Promise<
    BentleyAPIResponse<T extends "representation"
      ? GetMultiRepositoryResourceRepresentationResponse
      : GetMultiRepositoryResourceMinimalResponse>
  > {
    const headers = this.getResultModeHeaders(resultMode);
    let url = `${this._baseUrl}/repositories/${repositoryId}/resources`;
    const query = this.getQueryStringArg(ITwinsClient.ODataParamMapping, args);
    if (query !== "") {
      url += `?${query}`;
    }

    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      headers,
      true
    );
  }

  /** Get graphics metadata for a global repository resource
   * @param accessToken The client access token string for authorization
   * @param repositoryId The global repository identifier
   * @param resourceId The resource identifier
   * @returns Promise that resolves with graphics metadata including content type, URI, and authentication
   * @example
   * ```typescript
   * const graphics = await client.getGlobalResourceGraphics(token, "cesium", "3954");
   * ```
   * @beta
   */
  public async getGlobalResourceGraphics(
    accessToken: AccessToken,
    repositoryId: string,
    resourceId: string
  ): Promise<BentleyAPIResponse<ResourceGraphicsResponse>> {
    const url = `${this._baseUrl}/repositories/${repositoryId}/resources/${resourceId}/graphics`;
    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      undefined,
      true
    );
  }

  /** Create a new iTwin Repository
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin
   * @param repository The Repository data to be created
   * @returns Promise that resolves with the created repository details
   * @beta
   */
  public async createRepository(
    accessToken: AccessToken,
    iTwinId: string,
    repository: NewRepositoryConfig
  ): Promise<BentleyAPIResponse<SingleRepositoryResponse>> {
    const url = `${this._baseUrl}/${iTwinId}/repositories`;
    return this.sendGenericAPIRequest(accessToken, "POST", url, repository);
  }

  /** Delete the specified iTwin Repository
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin
   * @param repositoryId The id of the Repository to delete
   * @returns Promise that resolves when the repository is successfully deleted
   */
  public async deleteRepository(
    accessToken: AccessToken,
    iTwinId: string,
    repositoryId: string
  ): Promise<BentleyAPIResponse<undefined>> {
    const url = `${this._baseUrl}/${iTwinId}/repositories/${repositoryId}`;
    return this.sendGenericAPIRequest(accessToken, "DELETE", url);
  }

  /** Get repositories accessible to user with optional filtering
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin
   * @param arg Optional query arguments for repository class and subClass identifiers. If subClass is specified, class is also required.
   * @returns Promise that resolves with an array of repositories, may be empty
   */
  public async getRepositories(
    accessToken: AccessToken,
    iTwinId: string,
    arg?:
      | { class: Repository["class"] }
      | { class: Repository["class"]; subClass: Repository["subClass"] }
  ): Promise<BentleyAPIResponse<MultiRepositoriesResponse>> {
    const url = `${
      this._baseUrl
    }/${iTwinId}/repositories/?${this.getQueryStringArg(
      ITwinsClient.repositoryParamMapping,
      arg
    )}`;

    return this.sendGenericAPIRequest(accessToken, "GET", url);
  }

  /** Get a specific repository by ID
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin
   * @param repositoryId The id of the Repository
   * @returns Promise that resolves with the repository details
   * @beta
   */
  public async getRepository(
    accessToken: AccessToken,
    iTwinId: string,
    repositoryId: string
  ): Promise<BentleyAPIResponse<SingleRepositoryResponse>> {
    const url = `${this._baseUrl}/${iTwinId}/repositories/${repositoryId}`;
    return this.sendGenericAPIRequest(accessToken, "GET", url);
  }

  /** Update the specified iTwin Repository
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin
   * @param repositoryId The id of the Repository
   * @param repository Updated repository data (excluding id, class, and subClass)
   * @returns Promise that resolves with the updated repository
   * @beta
   */
  public async updateRepository(
    accessToken: AccessToken,
    iTwinId: string,
    repositoryId: string,
    repository: Partial<Omit<Repository, "id" | "class" | "subClass" | "capabilities">>
  ): Promise<BentleyAPIResponse<SingleRepositoryResponse>> {
    const url = `${this._baseUrl}/${iTwinId}/repositories/${repositoryId}`;
    return this.sendGenericAPIRequest(accessToken, "PATCH", url, repository);
  }

  /**
   * Create a repository resource for a repository that exposes a resources collection
   * @param accessToken - The client access token string for authorization
   * @param iTwinId - The id of the iTwin that contains the repository
   * @param repositoryId - The id of the repository to add the resource to
   * @param repositoryResource - The resource id, displayName, and optional type
   * @returns Promise that resolves with the created repository resource details
   *
   * @beta
   */
  public async createRepositoryResource(
    accessToken: AccessToken,
    iTwinId: string,
    repositoryId: string,
    repositoryResource: Pick<GetRepositoryResourceMinimalResponse["resource"], "id" | "displayName" | "type">
  ): Promise<BentleyAPIResponse<PostRepositoryResourceResponse>> {
    const url = `${this._baseUrl}/${iTwinId}/repositories/${repositoryId}/resources`;
    return this.sendGenericAPIRequest(
      accessToken,
      "POST",
      url,
      repositoryResource
    );
  }

  /**
   * Delete a repository resource
   * @param accessToken - The client access token string for authorization
   * @param iTwinId - The id of the iTwin that contains the repository
    * @param repositoryId - The id of the repository that contains the resource
   * @param resourceId - The id repository resource to delete
   * @returns Promise that resolves when the iTwin is successfully deleted
   *
   * @beta
   */
  public async deleteRepositoryResource(
    accessToken: AccessToken,
    iTwinId: string,
    repositoryId: string,
    resourceId: string
  ): Promise<BentleyAPIResponse<undefined>> {
    const url = `${this._baseUrl}/${iTwinId}/repositories/${repositoryId}/resources/${resourceId}`;
    return this.sendGenericAPIRequest(
      accessToken,
      "DELETE",
      url
    );
  }

  /**
   * Get a specific repository resource by ID
   *
   * Automatically follows 302 redirects to federated repository endpoints when the repository
   * uses a federated architecture. Authentication headers are forwarded transparently.
   *
   * @param accessToken - The client access token string for authorization
   * @param iTwinId - The id of the iTwin that contains the repository
   * @param repositoryId - The id of the repository containing the resource
   * @param resourceId - The unique id of the repository resource to retrieve
   * @param resultMode - Optional result mode controlling the level of detail returned (minimal or representation)
   * @returns Promise that resolves with the repository resource details in the requested format
   * @example
   * ```typescript
   * // Returns GetRepositoryResourceMinimalResponse
   * const minimal = await client.getRepositoryResource(token, "iTwinId", "repoId", "resourceId", "minimal");
   *
   * // Returns GetRepositoryResourceRepresentationResponse
   * const detailed = await client.getRepositoryResource(token, "iTwinId", "repoId", "resourceId", "representation");
   *
   * // Defaults to minimal when no resultMode specified
   * const defaultResult = await client.getRepositoryResource(token, "iTwinId", "repoId", "resourceId");
   * ```
   * @beta
   */
  public async getRepositoryResource<T extends ResultMode = "minimal">(
    accessToken: AccessToken,
    iTwinId: string,
    repositoryId: string,
    resourceId: string,
    resultMode?: T
  ): Promise<
    BentleyAPIResponse<T extends "representation"
      ? GetRepositoryResourceRepresentationResponse
      : GetRepositoryResourceMinimalResponse>
  > {
    const headers = this.getResultModeHeaders(resultMode);
    const url = `${this._baseUrl}/${iTwinId}/repositories/${repositoryId}/resources/${resourceId}`;
    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      headers,
      true
    );
  }

  /**
   * Get multiple repository resources with optional filtering and pagination
   *
   * Automatically follows 302 redirects to federated repository endpoints when the repository
   * uses a federated architecture. Authentication headers are forwarded transparently.
   *
   * @param accessToken - The client access token string for authorization
   * @param iTwinId - The id of the iTwin that contains the repository
   * @param repositoryId - The id of the repository containing the resources
   * @param args - Optional query parameters for search, pagination (skip, top)
   * @param resultMode - Optional result mode controlling the level of detail returned (minimal or representation)
   * @returns Promise that resolves with an array of repository resources in the requested format
   * @example
   * ```typescript
   * // Returns GetMultiRepositoryResourceMinimalResponse
   * const minimal = await client.getRepositoryResources(token, "iTwinId", "repoId", undefined, "minimal");
   *
   * // Returns GetMultiRepositoryResourceRepresentationResponse
   * const detailed = await client.getRepositoryResources(token, "iTwinId", "repoId", { search: "test" }, "representation");
   *
   * // Defaults to minimal when no resultMode specified
   * const defaultResult = await client.getRepositoryResources(token, "iTwinId", "repoId");
   * ```
   * @beta
   */
  public async getRepositoryResources<T extends ResultMode = "minimal">(
    accessToken: AccessToken,
    iTwinId: string,
    repositoryId: string,
    args?: Pick<ODataQueryParams, "search" | "skip" | "top">,
    resultMode?: T
  ): Promise<
    BentleyAPIResponse<T extends "representation"
      ? GetMultiRepositoryResourceRepresentationResponse
      : GetMultiRepositoryResourceMinimalResponse>
  > {
    const headers = this.getResultModeHeaders(resultMode);
    const url = `${
      this._baseUrl
    }/${iTwinId}/repositories/${repositoryId}/resources?${this.getQueryStringArg(
      ITwinsClient.ODataParamMapping,
      args
    )}`;
    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      headers,
      true
    );
  }

  /**
   * Get a list of resources from a repository using a capability URI
   *
   * This method enables direct calls to federated repository endpoints using URIs from
   * repository capabilities.
   *
   * @param accessToken - The client access token string for authorization
   * @param uri - The capability URI from repository.capabilities.resources.uri
   * @param args - Optional OData query parameters for filtering and pagination
   * @param resultMode - Optional result mode controlling the level of detail returned (minimal or representation)
   * @returns Promise that resolves with the list of repository resources in the requested format
   * @example
   * ```typescript
   * // Get repository with capabilities
   * const repo = await client.getRepository(token, iTwinId, repositoryId);
   *
   * // Extract capability URI
   * const resourcesUri = repo.data?.repository.capabilities?.resources?.uri;
   *
   * if (resourcesUri) {
   *   // Returns GetMultiRepositoryResourceMinimalResponse
   *   const minimal = await client.getRepositoryResourcesByUri(token, resourcesUri, undefined, "minimal");
   *
   *   // Returns GetMultiRepositoryResourceRepresentationResponse
   *   const detailed = await client.getRepositoryResourcesByUri(token, resourcesUri, undefined, "representation");
   *
   *   // Defaults to minimal when no resultMode specified
   *   const defaultResult = await client.getRepositoryResourcesByUri(token, resourcesUri);
   * }
   * ```
   * @beta
   */
  public async getRepositoryResourcesByUri<T extends ResultMode = "minimal">(
    accessToken: AccessToken,
    uri: string,
    args?: Pick<ODataQueryParams, "search" | "skip" | "top">,
    resultMode?: T
  ): Promise<
    BentleyAPIResponse<T extends "representation"
      ? GetMultiRepositoryResourceRepresentationResponse
      : GetMultiRepositoryResourceMinimalResponse>
  > {
    const headers = this.getResultModeHeaders(resultMode);
    const urlWithQuery = args
      ? `${uri}?${this.getQueryStringArg(ITwinsClient.ODataParamMapping, args)}`
      : uri;

    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      urlWithQuery,
      undefined,
      headers,
      true
    );
  }

  /**
   * Get a specific resource from a repository using a capability URI
   *
   * This method enables direct calls to federated repository endpoints using URIs from
   * repository capabilities.
   *
   * @param accessToken - The client access token string for authorization
   * @param uri - The capability URI from repository.capabilities.resources.uri for a specific resource
   * @param resultMode - Optional result mode controlling the level of detail returned (minimal or representation)
   * @returns Promise that resolves with the repository resource details in the requested format
   * @example
   * ```typescript
   * // Get repository with capabilities
   * const repo = await client.getRepository(token, iTwinId, repositoryId);
   *
   * // Construct resource URI (typically from a previous query or known resource ID)
   * const baseUri = repo.data?.repository.capabilities?.resources?.uri;
   * const resourceUri = `${baseUri}/resourceId`;
   *
   * if (resourceUri) {
   *   // Returns GetRepositoryResourceMinimalResponse
   *   const minimal = await client.getRepositoryResourceByUri(token, resourceUri, "minimal");
   *
   *   // Returns GetRepositoryResourceRepresentationResponse
   *   const detailed = await client.getRepositoryResourceByUri(token, resourceUri, "representation");
   *
   *   // Defaults to minimal when no resultMode specified
   *   const defaultResult = await client.getRepositoryResourceByUri(token, resourceUri);
   * }
   * ```
   * @beta
   */
  public async getRepositoryResourceByUri<T extends ResultMode = "minimal">(
    accessToken: AccessToken,
    uri: string,
    resultMode?: T
  ): Promise<
    BentleyAPIResponse<T extends "representation"
      ? GetRepositoryResourceRepresentationResponse
      : GetRepositoryResourceMinimalResponse>
  > {
    const headers = this.getResultModeHeaders(resultMode);
    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      uri,
      undefined,
      headers,
      true
    );
  }


  /**
   * Retrieves graphics metadata for a specific repository resource using ID-based parameters.
   *
   *
   * Returns graphics content URIs and authentication information needed to access visualization data
   * for a resource. The response includes content type, access URI, optional authentication credentials,
   * and CesiumJS provider configuration when applicable. This method supports redirect-based routing to
   * federated graphics services.
   *
   * For federated architecture support, consider using getResourceGraphicsByUri with the URI
   * from resource.capabilities.graphics.uri instead.
   *
   * @param accessToken - The client access token string for authorization
   * @param iTwinId - The iTwin identifier
   * @param repositoryId - The repository identifier
   * @param resourceId - The resource identifier
   * @param arg - Optional iModel version and graphics content type filters
   * @returns Promise that resolves with graphics metadata including content type, URI, and authentication
   * @example
   * ```typescript
   * // Get graphics for a specific resource
   * const graphics = await client.getResourceGraphics(
   *   token,
   *   'itwin-id',
   *   'imodels',
   *   'imodel-resource-id'
   * );
   *
   * if (graphics.data) {
   *   graphics.data.graphics.forEach(graphic => {
   *     console.log('Content type:', graphic.type);
   *     console.log('Graphics URI:', graphic.uri);
   *
   *     // Handle authentication if present
   *     if (graphic.authentication) {
   *       switch (graphic.authentication.type) {
   *         case 'Header':
   *         case 'QueryParameter':
   *           console.log('Auth key:', graphic.authentication.key);
   *           break;
   *         case 'Basic':
   *           console.log('Username:', graphic.authentication.username);
   *           break;
   *       }
   *     }
   *   });
   * }
   * ```
   * @beta
   */
  public async getResourceGraphics(
    accessToken: AccessToken,
    iTwinId: string,
    repositoryId: string,
    resourceId: string,
    arg?: ResourceGraphicsQueryArgs
  ): Promise<BentleyAPIResponse<ResourceGraphicsResponse>> {
    let url = `${this._baseUrl}/${iTwinId}/repositories/${repositoryId}/resources/${resourceId}/graphics`;
    const query = this.getQueryStringArg(
      ITwinsClient.repositoryGraphicsParamMapping,
      arg
    );
    if (query !== "") url += `?${query}`;
    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      undefined,
      true
    );
  }

  /**
   * Get graphics metadata for a repository resource using a capability URI
   *
   * This method enables direct calls to federated graphics endpoints using URIs from
   * resource capabilities. Instead of constructing URLs from iTwinId, repositoryId, and
   * resourceId, it accepts the URI directly from capabilities.graphics.uri.
   *
   * Note: This method requires that the resource supports graphics capabilities and that
   * the access token has appropriate permissions for the target graphics service.
   *
   * @param accessToken - The client access token string for authorization
   * @param uri - The capability URI from resource.capabilities.graphics.uri
   * @returns Promise that resolves with the graphics metadata including authentication and provider information
   * @example
   * ```typescript
   * // Get resource with graphics capability
   * const resource = await client.getRepositoryResource(token, iTwinId, repositoryId, resourceId);
   *
   * // Extract graphics capability URI
   * const graphicsUri = resource.data?.resource.capabilities?.graphics?.uri;
   *
   * if (graphicsUri) {
   *   const graphics = await client.getResourceGraphicsByUri(token, graphicsUri);
   *
   *   graphics.data?.graphics.forEach((graphic) => {
   *     console.log('Graphics content type:', graphic.type);
   *     console.log('Graphics URI:', graphic.uri);
   *   });
   * }
   * ```
   * @beta
   */
  public async getResourceGraphicsByUri(
    accessToken: AccessToken,
    uri: string
  ): Promise<BentleyAPIResponse<ResourceGraphicsResponse>> {
    return this.sendGenericAPIRequest(accessToken, "GET", uri, undefined, undefined, true);
  }

  /** Get a specific iTwin by ID
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin
   * @param resultMode (Optional) iTwin result mode: minimal or representation
   * @returns Promise that resolves with the iTwin details
   * @example
   * ```typescript
   * // Returns ITwinMinimalResponse
   * const minimal = await client.getITwin(token, "id", "minimal");
   *
   * // Returns ITwinRepresentationResponse
   * const detailed = await client.getITwin(token, "id", "representation");
   *
   * // Defaults to minimal when no resultMode specified
   * const defaultResult = await client.getITwin(token, "id");
   * ```
   */
  public async getITwin<T extends ResultMode = "minimal">(
    accessToken: AccessToken,
    iTwinId: string,
    resultMode?: T
  ): Promise<BentleyAPIResponse<T extends "representation"
    ? ITwinRepresentationResponse
    : ITwinMinimalResponse>> {
    const headers = this.getResultModeHeaders(resultMode);
    const url = `${this._baseUrl}/${iTwinId}`;
    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      headers
    );
  }

  /** Get iTwins accessible to the user with optional filtering and pagination
   * @param accessToken The client access token string
   * @param arg Optional query parameters, result mode, query scope, and maximum return count
   * @returns A page of iTwins and, when available, responseHeaders.totalCount capped by the server's maxReturn.
   * @example
   * ```typescript
   * // Minimal iTwins
   * const minimal = await client.getITwins(token, { resultMode: "minimal", search: "test" });
   *
   * // Full iTwins
   * const detailed = await client.getITwins(token, { resultMode: "representation", filter: "type eq 'Project'" });
   *
   * // Defaults to minimal. top limits the page size; maxReturn caps the count across pages.
   * const page = await client.getITwins(token, { top: 25, maxReturn: 500 });
   * const pageSize = page.data?.iTwins.length;
   * const total = page.responseHeaders?.totalCount;
   * const limit = page.responseHeaders?.maxReturn;
   * ```
   */
  public async getITwins<T extends ITwinsGetQueryArg = ITwinsGetHeaderArgs>(
    accessToken: AccessToken,
    arg?: T
  ): Promise<ITwinsListResponse<T>> {
    const headers = this.getHeaders(arg);
    const url = `${this._baseUrl}/?${this.getQueryStringArg(
      ITwinsClient.iTwinsQueryParamMapping,
      arg ?? {}
    )}`;

    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      headers,
      false,
      parseITwinsHeaders
    );
  }

  /** Create a new iTwin
   * @param accessToken The client access token string
   * @param iTwin The iTwin data to be created
   * @returns Promise that resolves with the created iTwin details
   */
  public async createITwin(
    accessToken: AccessToken,
    iTwin: ItwinCreate
  ): Promise<BentleyAPIResponse<ITwinRepresentationResponse>> {
    const url = `${this._baseUrl}/`;
    return this.sendGenericAPIRequest(accessToken, "POST", url, iTwin);
  }

  /** Update the specified iTwin
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin to update
   * @param iTwin The iTwin data to be updated (partial update supported)
   * @returns Promise that resolves with the updated iTwin details
   */
  public async updateItwin(
    accessToken: AccessToken,
    iTwinId: string,
    iTwin: ItwinUpdate
  ): Promise<BentleyAPIResponse<ITwinRepresentationResponse>> {
    const url = `${this._baseUrl}/${iTwinId}`;
    return this.sendGenericAPIRequest(accessToken, "PATCH", url, iTwin);
  }

  /** Delete the specified iTwin
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin to delete
   * @returns Promise that resolves when the iTwin is successfully deleted
   */
  public async deleteItwin(
    accessToken: AccessToken,
    iTwinId: string
  ): Promise<BentleyAPIResponse<undefined>> {
    const url = `${this._baseUrl}/${iTwinId}`;
    return this.sendGenericAPIRequest(accessToken, "DELETE", url);
  }

  /** Get the primary account accessible to the user
   * @param accessToken The client access token string
   * @returns Promise that resolves with the primary account details
   */
  public async getPrimaryAccount(
    accessToken: AccessToken
  ): Promise<BentleyAPIResponse<ITwinMinimalResponse>> {
    const url = `${this._baseUrl}/myprimaryaccount`;
    return this.sendGenericAPIRequest(accessToken, "GET", url, undefined);
  }

  /**
   * Get the account for the specified iTwin
   * @param accessToken The client access token string
   * @param iTwinId The id of the iTwin
   * @param resultMode (Optional) Result mode: minimal or representation
   * @returns Promise that resolves with the account details
   * @example
   * ```typescript
   * // Returns ITwinMinimalResponse
   * const minimal = await client.getITwinAccount(token, "id", "minimal");
   *
   * // Returns ITwinRepresentationResponse
   * const detailed = await client.getITwinAccount(token, "id", "representation");
   *
   * // Defaults to minimal when no resultMode specified
   * const defaultResult = await client.getITwinAccount(token, "id");
   * ```
   */
  public async getITwinAccount<T extends ResultMode = "minimal">(
    accessToken: AccessToken,
    iTwinId: string,
    resultMode?: T
  ): Promise<BentleyAPIResponse<T extends "representation"
    ? ITwinRepresentationResponse
    : ITwinMinimalResponse>> {
    const headers = this.getResultModeHeaders(resultMode);
    const url = `${this._baseUrl}/${iTwinId}/account`;
    return this.sendGenericAPIRequest(
      accessToken,
      "GET",
      url,
      undefined,
      headers
    );
  }

  /**
   * Format the request headers for iTwin list operations.
   */
  protected getHeaders(arg?: ITwinsGetHeaderArgs): Record<string, string> {
    return {
      ...this.getResultModeHeaders(arg?.resultMode),
      ...this.getQueryScopeHeaders(arg?.queryScope),
      ...this.getMaxReturnHeaders(arg?.maxReturn),
    };
  }

  /**
   * Format result mode parameter into a headers entry
   * @param resultMode (Optional) iTwin result mode, defaults to "minimal"
   * @returns Headers object with prefer header for result mode
   * @protected
   */
  protected getResultModeHeaders(
    resultMode: ResultMode = "minimal"
  ): Record<string, string> {
    return {
      prefer: `return=${resultMode}`,
    };
  }

  /**
   * Format query scope parameter into a headers entry
   * @param queryScope (Optional) iTwin query scope, defaults to "memberOfItwin"
   * @returns Headers object with x-itwin-query-scope header
   * @protected
   */
  protected getQueryScopeHeaders(
    queryScope: ITwinQueryScope = "memberOfItwin"
  ): Record<string, string> {
    return {
      "x-itwin-query-scope": queryScope,
    };
  }

  /**
   * Format max return parameter into a headers entry
   * @param maxReturn Optional maximum number of iTwins across all pages
   * @returns The `X-Max-Return` header when specified, otherwise no header so the server applies its default
   * @protected
   */
  protected getMaxReturnHeaders(
    maxReturn?: number
  ): Record<string, string> {
    return maxReturn === undefined ? {} : { "x-max-return": maxReturn.toString() };
  }
}

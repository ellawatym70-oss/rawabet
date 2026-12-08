import { getSectionByUrlSlug } from "@/lib/format/arabic";
import { parseSearchParams } from "./search-params";
import {
  getFrontpageSelection, getFrontpageSpotlight, getHybridFrontpageData, getPublicSiteSettings, getPublishedArticlesPage,
  getPublicTopics, getPublicAuthors, getPublicAuthorBySlug, getPublishedCollections,
  getCollectionBySlug, getActiveTopicsForSection, getPublicTopicBySlug, getPublicNavigationData,
} from "./queries";

export const publicViewLoaders = {
  async chrome() {
    const [nav, settings] = await Promise.all([getPublicNavigationData(), getPublicSiteSettings()]);
    return { nav, settings };
  },
  async feed() {
    const [{ railArticles, hasPublishedContent }, settings] = await Promise.all([getFrontpageSelection(), getPublicSiteSettings()]);
    return { data: { railArticles, hasPublishedContent }, settings };
  },
  async spotlight() {
    return { spotlightCollection: await getFrontpageSpotlight() };
  },
  async frontpage() {
    const [data, settings] = await Promise.all([getHybridFrontpageData(), getPublicSiteSettings()]);
    return { data, settings };
  },
  async archive(params: URLSearchParams) {
    const { page, type: selectedType, angleSlug } = parseSearchParams(params);
    const [articlesPage, topics, settings] = await Promise.all([
      getPublishedArticlesPage({ page, limit: 15, type: selectedType, angleSlug }),
      getPublicTopics(),
      getPublicSiteSettings(),
    ]);
    return { articlesPage, topics, settings, selectedType, angleParam: angleSlug ?? "" };
  },
  async authors() {
    const [authors, settings] = await Promise.all([getPublicAuthors(), getPublicSiteSettings()]);
    return { authors, settings };
  },
  async author(params: URLSearchParams) {
    const author = await getPublicAuthorBySlug(params.get("slug") ?? "");
    if (!author) return null;
    const { page } = parseSearchParams(params);
    const [articlesPage, settings] = await Promise.all([
      getPublishedArticlesPage({ page, limit: 12, authorId: author.id }),
      getPublicSiteSettings(),
    ]);
    return { author, articlesPage, settings };
  },
  async collections() {
    const [collections, settings] = await Promise.all([getPublishedCollections(), getPublicSiteSettings()]);
    return { collections, settings };
  },
  async collection(params: URLSearchParams) {
    const { page } = parseSearchParams(params);
    const [data, settings] = await Promise.all([
      getCollectionBySlug(params.get("slug") ?? "", page),
      getPublicSiteSettings(),
    ]);
    return data ? { data, settings } : null;
  },
  async section(params: URLSearchParams) {
    const descriptor = getSectionByUrlSlug(params.get("slug") ?? "");
    if (!descriptor) return null;
    const { page, angleSlug } = parseSearchParams(params);
    const [articlesPage, activeTopics, fallback, settings] = await Promise.all([
      getPublishedArticlesPage({ page, limit: 12, type: descriptor.type, angleSlug }),
      getActiveTopicsForSection(descriptor.type),
      angleSlug ? getPublicTopicBySlug(angleSlug) : Promise.resolve(null),
      getPublicSiteSettings(),
    ]);
    const topics = fallback && !activeTopics.some((topic) => topic.slug === fallback.slug)
      ? [...activeTopics, fallback]
      : activeTopics;
    return { articlesPage, topics, settings, descriptor, angleSlug: angleSlug ?? "" };
  },
  async topic(params: URLSearchParams) {
    const topic = await getPublicTopicBySlug(params.get("slug") ?? "");
    if (!topic) return null;
    const { page } = parseSearchParams(params);
    const [articlesPage, allTopics, settings] = await Promise.all([
      getPublishedArticlesPage({ page, limit: 12, angleSlug: topic.slug }),
      getPublicTopics(),
      getPublicSiteSettings(),
    ]);
    return { topic, articlesPage, allTopics, settings };
  },
};

export type PublicView = keyof typeof publicViewLoaders;
export type PublicViewData<View extends PublicView> =
  NonNullable<Awaited<ReturnType<(typeof publicViewLoaders)[View]>>>;

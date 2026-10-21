import { useEffect } from "react";

const SITE_URL = "https://fmmdrillsense.vercel.app";

// Each entry: [selector, attribute that holds the value, attributes used to create the tag if it is missing]
const TAGS = {
  description: ["meta[name='description']", "content", { name: "description" }],
  ogTitle: ["meta[property='og:title']", "content", { property: "og:title" }],
  ogDescription: ["meta[property='og:description']", "content", { property: "og:description" }],
  ogUrl: ["meta[property='og:url']", "content", { property: "og:url" }],
  twitterTitle: ["meta[name='twitter:title']", "content", { name: "twitter:title" }],
  twitterDescription: ["meta[name='twitter:description']", "content", { name: "twitter:description" }],
  robots: ["meta[name='robots']", "content", { name: "robots" }],
  canonical: ["link[rel='canonical']", "href", { rel: "canonical" }],
};

function ensureTag([selector, , attrs]) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(selector.startsWith("link") ? "link" : "meta");
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  }
  return el;
}

/**
 * Sets the document title, description, canonical URL and social share tags for a public page,
 * and restores the previous values when the page unmounts.
 * usePageMeta({ title, description, path, noindex })
 */
export default function usePageMeta({ title, description, path = "/", noindex = false }) {
  useEffect(() => {
    const url = `${SITE_URL}${path}`;
    const values = {
      description,
      ogTitle: title,
      ogDescription: description,
      ogUrl: url,
      twitterTitle: title,
      twitterDescription: description,
      robots: noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large",
      canonical: url,
    };
    const previousTitle = document.title;
    const previous = [];
    if (title) document.title = title;
    Object.entries(values).forEach(([key, value]) => {
      if (!value) return;
      const spec = TAGS[key];
      const el = ensureTag(spec);
      previous.push([el, spec[1], el.getAttribute(spec[1])]);
      el.setAttribute(spec[1], value);
    });
    return () => {
      document.title = previousTitle;
      previous.forEach(([el, attr, value]) => { if (value == null) el.removeAttribute(attr); else el.setAttribute(attr, value); });
    };
  }, [title, description, path, noindex]);
}

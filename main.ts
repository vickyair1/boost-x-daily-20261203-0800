// boost-x daily entry reader
//
// The entry for this bounty is a small set of quote-post links on X.
// This program gathers those links from POSTS.json (stored beside this
// file), keeps only well-formed X status addresses, sanity-checks the
// collection, and hands the cleaned list to the grader as entry.json.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

// A valid link is exactly an x.com status address: scheme, host, a
// handle made of letters/digits/underscores, then a numeric post id.
// Anchors on both ends mean nothing may precede or follow the match.
const STATUS_ADDRESS = /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/\d+$/;

const OUTPUT_DIRECTORY = '/output';
const MAX_LINKS = 4;

interface PostsFile {
  posts?: unknown;
}

// One entry in the posts list is either the link itself or a small
// record carrying it under a url field. Anything else yields null.
function linkFrom(entry: unknown): string | null {
  if (typeof entry === 'string') {
    return entry;
  }
  if (entry !== null && typeof entry === 'object') {
    const candidate = (entry as { url?: unknown }).url;
    if (typeof candidate === 'string') {
      return candidate;
    }
  }
  return null;
}

// Load the posts file that lives next to this script. Resolving the
// path against import.meta.url keeps the lookup correct no matter
// which directory the process was launched from.
function loadPosts(): unknown[] {
  const postsLocation = new URL('./POSTS.json', import.meta.url);
  const documentText = readFileSync(postsLocation, 'utf8');
  const document = JSON.parse(documentText) as PostsFile;
  if (!Array.isArray(document.posts)) {
    throw new Error('POSTS.json does not contain a posts array');
  }
  return document.posts;
}

// Reduce the raw list to the links worth submitting: pull a candidate
// string out of every entry, then keep only the ones that match the
// status-address shape in full.
function collectLinks(entries: unknown[]): string[] {
  const collected: string[] = [];
  for (const entry of entries) {
    const link = linkFrom(entry);
    if (link !== null && STATUS_ADDRESS.test(link)) {
      collected.push(link);
    }
  }
  return collected;
}

// The grader expects between one and four distinct posts. An empty
// list, an oversized list, or a repeated link all mean the entry was
// assembled wrong, so stop loudly instead of writing bad output.
function checkLinks(links: string[]): void {
  if (links.length === 0) {
    throw new Error('no valid X status links found in POSTS.json');
  }
  if (links.length > MAX_LINKS) {
    throw new Error(`too many X status links: ${links.length} (max ${MAX_LINKS})`);
  }
  const seen = new Set<string>();
  for (const link of links) {
    if (seen.has(link)) {
      throw new Error(`duplicate X status link: ${link}`);
    }
    seen.add(link);
  }
}

// Write the surviving links to /output/entry.json in a stable,
// pretty-printed shape, creating the output directory first when it
// does not exist yet.
function emitEntry(links: string[]): void {
  mkdirSync(OUTPUT_DIRECTORY, { recursive: true });
  const payload = JSON.stringify({ posts: links }, null, 2) + '\n';
  writeFileSync(`${OUTPUT_DIRECTORY}/entry.json`, payload);
}

const links = collectLinks(loadPosts());
checkLinks(links);
emitEntry(links);
console.log(`boost-x entry: ${links.length} post(s)`);

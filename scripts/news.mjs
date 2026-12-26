// Fetches the latest headlines from CNN, BBC News and TIME.mk and writes news.json.
// Run by .github/workflows/news.yml every 30 minutes; the site reads the file from the "news" branch.
import { writeFileSync } from "node:fs";

const max = 10;
// CNN's old RSS feeds stopped updating in 2023, so CNN comes from its Google News sitemap.
const feeds = {
  cnn: { url: "https://edition.cnn.com/sitemap/news.xml", item: "url", title: "news:title", link: "loc", date: "news:publication_date" },
  bbc: { url: "https://feeds.bbci.co.uk/news/world/rss.xml", item: "item", title: "title", link: "link", date: "pubDate" },
  timemk: { url: "https://time.mk/rss/all", item: "item", title: "title", link: "link", date: "pubDate" }
};

const decode = (s) => s
  .replace(/^<!\[CDATA\[/, "").replace(/\]\]>$/, "")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&")
  .replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tag = (xml, name) => {
  const m = xml.match(new RegExp("<" + esc(name) + "(?:\\s[^>]*)?>([^]*?)</" + esc(name) + ">"));
  return m ? decode(m[1].trim()) : "";
};

async function headlines(feed) {
  const res = await fetch(feed.url, { headers: { "User-Agent": "Mozilla/5.0 (ringovinc.com news ticker)" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(feed.url + " " + res.status);
  const xml = await res.text();
  const items = [];
  const blocks = xml.match(new RegExp("<" + feed.item + "[\\s>][^]*?</" + feed.item + ">", "g")) || [];
  for (const block of blocks) {
    const title = tag(block, feed.title);
    const link = tag(block, feed.link);
    const date = Date.parse(tag(block, feed.date)) || 0;
    if (title && /^https?:\/\//.test(link) && !/\/(video|cnn-underscored)\//.test(link) && !items.some((i) => i.title === title)) items.push({ title, link, date });
  }
  items.sort((a, b) => b.date - a.date);
  return items.slice(0, max).map(({ title, link }) => ({ title, link }));
}

const out = { updated: new Date().toISOString() };
for (const [name, feed] of Object.entries(feeds)) {
  try { out[name] = await headlines(feed); }
  catch (e) { console.error(name, e.message); out[name] = []; }
  console.log(name, out[name].length);
}
writeFileSync(process.argv[2] || "news.json", JSON.stringify(out, null, 1));

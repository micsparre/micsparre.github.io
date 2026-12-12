import { appendFileSync } from "node:fs";

// Check what readers actually see. External availability never gates the local build.
const site = new URL("https://michaelsparre.com/");
const options = () => ({ signal: AbortSignal.timeout(12_000) });
const home = await fetch(site, options());
if (!home.ok) throw new Error(`Homepage returned ${home.status}`);
const html = await home.text();
const links = new Set(
  Array.from(html.matchAll(/<a\b[^>]*\bhref="(https?:\/\/[^"]+)"/gi), ([, href]) =>
    new URL(href.replaceAll("&amp;", "&")).href
  ).filter((href) => new URL(href).origin !== site.origin)
);
if (!links.size) throw new Error("No external links found");

const report = ["| URL | Response |", "| --- | --- |"];
for (const href of links) {
  let result;
  try {
    const response = await fetch(href, options());
    await response.body?.cancel();
    if ([403, 429, 999].includes(response.status)) {
      result = `Unverified (${response.status})`;
    } else {
      result = response.status;
      if (!response.ok) process.exitCode = 1;
    }
  } catch (error) {
    result = error.name;
    process.exitCode = 1;
  }
  report.push(`| <${href}> | ${result} |`);
}

const summary = report.join("\n") + "\n";
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);

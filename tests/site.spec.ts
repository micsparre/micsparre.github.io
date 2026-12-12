import { expect, test, type Locator } from "@playwright/test";

test.beforeEach(async ({ page, baseURL }) => {
  await page.clock.setFixedTime(new Date("2026-01-15T20:00:00Z"));
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort()
  );
  await page.goto("/");
});

test("published assets resolve without falling back to the HTML page", async ({ page, request }) => {
  async function localAsset(path: string | null, mime: RegExp) {
    expect(path).toBeTruthy();
    const url = new URL(path!, page.url());
    expect(url.origin).toEqual(new URL(page.url()).origin);
    const res = await request.get(url.href, { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(mime);
    return res;
  }

  const resume = page.getByRole("link", { name: "Resume" });
  await expect(resume).toBeVisible();
  const pdf = await localAsset(await resume.getAttribute("href"), /^application\/pdf\b/);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  const manifest = await localAsset(
    await page.locator('link[rel="manifest"]').getAttribute("href"),
    /^application\/(manifest\+)?json\b/,
  );
  const { icons } = await manifest.json();
  expect(icons.length).toBeGreaterThan(0);
  const links = page.locator('link[rel~="icon"], link[rel="apple-touch-icon"]');
  expect(await links.count()).toBeGreaterThan(0);
  const paths = await links.evaluateAll((els) => els.map((el) => el.getAttribute("href")));
  for (const path of [...paths, ...icons.map((icon: { src: string }) => icon.src)]) {
    await localAsset(path, /^image\/png\b/);
  }
});

for (const width of [320, 1280]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("the content and keyboard navigation work without JavaScript", async ({ page }) => {
      await expect(page.locator("script")).toHaveCount(0);
      const name = page.getByRole("heading", { level: 1 });
      await expect(name).toBeVisible();
      await expect(name).toHaveText(await page.title());
      const email = page.getByRole("link", { name: "Email" });
      await expect(email).toBeVisible();
      await expect(email).toHaveAttribute("href", /^mailto:\S+@\S+/);
      await expect(page.locator("main h2")).toHaveText(["Work", "Writing", "Projects"]);
      await expect(page.locator("body")).toHaveCSS("background-color", "rgb(10, 10, 10)");

      function linksIn(section: string): Locator {
        const heading = page.getByRole("heading", { name: section, exact: true });
        return page.locator("section").filter({ has: heading }).getByRole("link");
      }
      const writing = linksIn("Writing");
      const projects = linksIn("Projects");
      await expect(writing).toHaveCount(3);
      await expect(projects).toHaveCount(9);
      for (const link of await writing.or(projects).all()) {
        await expect(link).toHaveAttribute("href", /^https:\/\/[^/\s]+/);
        await expect(link).toHaveAccessibleName(/\S/);
      }
      for (const project of await projects.all()) {
        const title = project.getByRole("heading", { level: 3 });
        await expect(title).toHaveText(/\S/);
        const text = (await title.innerText()).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        await expect(project).toHaveAccessibleName(new RegExp(text));
      }
      const clipped = await page.locator("h1, h2, h3, li p").evaluateAll((titles) =>
        titles.filter((el) => {
          const style = getComputedStyle(el);
          return (style.overflowX !== "visible" && el.scrollWidth > el.clientWidth)
            || (style.overflowY !== "visible" && el.scrollHeight > el.clientHeight);
        }).length
      );
      expect(clipped, "clipped titles").toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

      for (const link of await page.getByRole("link").all()) {
        await page.keyboard.press("Tab");
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport();
        await expect(link).toHaveCSS("outline-style", /^(auto|solid|dotted|dashed|double)$/);
        await expect(link).not.toHaveCSS("outline-width", "0px");
      }
    });

    test("Work, Writing and Projects match the reviewed page", async ({ page }) => {
      await page.evaluate(() => document.fonts.ready);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height });
      const sections = page.locator("section:has(h2)");
      const first = await sections.first().boundingBox();
      const last = await sections.last().boundingBox();
      if (!first || !last) throw new Error("Missing sections");
      const y = Math.floor(first.y);
      const clip = { x: 0, y, width, height: Math.ceil(last.y + last.height) - y };
      const image = await page.screenshot({ clip, animations: "disabled" });
      expect(image).toMatchSnapshot(`sections-${width}.png`);
    });
  });
}

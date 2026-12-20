import { test, expect } from "@playwright/test";
test.use({
  launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  reducedMotion: "reduce",
});
test("guest practice, unavailable provider, then controlled annotated turn", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name: string) => page.getByRole("button", { name });
  await page.goto("http://localhost:3000/arena");
  for (const width of [1280, 360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await button("Midnight ink").click();
  await button("Try the sample").click();
  await button("Dispute this flag").click();
  await expect(page.getByText("Nib reconsidered.")).toBeVisible();
  await button("Mark wrong").click();
  await expect(page.locator("mark")).toHaveCount(0);
  await button("Choose a live topic").click();
  await button("Homework in schools").click();
  await button("Enter the arena").click();
  const draft = page.locator("textarea");
  await draft.fill("Everybody agrees");
  if (process.env.TEST_NO_KEY) {
    await button("Send move").click();
    await expect(page.locator("main").getByRole("alert")).toContainText(
      "Gemini setup",
    );
    await expect(draft).toHaveValue("Everybody agrees");
  }
  await page.route("**/api/turn", (route) =>
    route.fulfill({
      json: {
        reply: "Is popularity enough?",
        mood: "smug",
        flags: [
          {
            id: "bandwagon",
            start: 0,
            end: 16,
            quote: "Everybody agrees",
            explanation: "Popularity alone.",
          },
        ],
      },
    }),
  );
  await page.route("**/api/dispute", (route) =>
    route.fulfill({ json: { upheld: false, reason: "I missed the context." } }),
  );
  await button("Send move").click();
  await expect(page.locator("mark")).toHaveText("Everybody agrees");
  await button("Dispute this flag").click();
  await expect(page.getByText("Marked wrong · excluded")).toBeVisible();
  expect(errors).toEqual([]);
});
test("keyboard onboarding remembers a local nickname and tone", async ({
  page,
}) => {
  await page.goto("http://localhost:3000/");
  await page.getByLabel("What should I call you").fill("Rae");
  await page.getByLabel("Nib’s tone").selectOption("Gentle Coach");
  await page.locator("#topic").fill("Library funding");
  await page.locator("#topic").press("Enter");
  await expect(page.locator("textarea")).toBeFocused();
  await expect(page.getByText(/Rae, Take your time/)).toBeVisible();
  await page.reload();
  await expect(page.locator("#nickname")).toHaveValue("Rae");
  await expect(page.getByLabel("Nib’s tone")).toHaveValue("Gentle Coach");
});
test("header sign-in, Google option and local profile round trip", async ({
  page,
}) => {
  await page.goto("http://localhost:3000/");
  await page.setViewportSize({ width: 360, height: 780 });
  await page.locator("header").getByRole("button", { name: "Sign in" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await dialog.getByText("Use a local profile").click();
  await dialog.getByRole("button", { name: "Create local profile" }).click();
  const submit = async (name: string) => {
    await dialog.getByLabel("Profile name").fill("River");
    await dialog
      .locator(".localLogin input[type=password]")
      .fill("sample passphrase");
    await dialog.getByRole("button", { name, exact: true }).click();
    await expect(
      dialog.getByRole("heading", { name: "Reasoning profile" }),
    ).toBeVisible();
  };
  await submit("Create profile");
  await dialog.getByRole("button", { name: "Sign out" }).click();
  await dialog.getByText("Use a local profile").click();
  await submit("Sign in");
  await page.keyboard.press("Escape");
  await expect(page.locator("header")).toContainText("River");
});
test("Nib's sample plays, stops and replays without debate requests", async ({
  page,
}) => {
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/")) calls++;
  });
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Hear Nib" }).click();
  await expect(page.locator(".speaking")).toBeVisible();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page.getByRole("button", { name: "Hear Nib" }).click();
  await expect(page.locator(".speaking")).toBeVisible();
  await page.getByRole("button", { name: "Voice replies" }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Voice replies" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(calls).toBe(0);
});

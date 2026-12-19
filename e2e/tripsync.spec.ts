import { test, expect } from "@playwright/test";

test.describe("TripSync Core Workflows", () => {
  test("Landing page renders and navigates to login/register", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByText("Plan Together. Travel Together. Split Smarter.")
    ).toBeVisible();
    await page.getByRole("link", { name: "Get Started" }).click();
    await expect(page).toHaveURL(/\/register/);
  });

  test("Full collaborative trip, expense, settlement, and chat workflow", async ({
    browser,
  }) => {
    const suffix = Date.now();
    const userAEmail = `rahul.${suffix}@example.com`;
    const userBEmail = `amit.${suffix}@example.com`;

    // User A registers and creates a trip
    const contextA = await browser.newContext();
    const pageA = await contextA.newPage();

    await pageA.goto("/register");
    await pageA.getByLabel("Full Name").fill("Rahul Verma");
    await pageA.getByLabel("Email Address").fill(userAEmail);
    await pageA.getByLabel("Password", { exact: true }).fill("Password123!");
    await pageA.getByLabel("Confirm Password").fill("Password123!");
    await pageA.locator('input[type="checkbox"]').check();
    await pageA.getByRole("button", { name: "Create Account" }).click();

    await expect(pageA).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    // Create Trip
    await pageA.goto("/dashboard/trips/create");
    await pageA.getByLabel("Trip Name").fill("Darjeeling E2E Trip");
    await pageA.getByRole("button", { name: "Next" }).click();
    await pageA.getByLabel("Primary Destination").fill("Darjeeling");
    await pageA.getByRole("button", { name: "Next" }).click();
    await pageA.getByRole("button", { name: "Next" }).click();
    await pageA.getByRole("button", { name: "Next" }).click();
    await pageA.getByRole("button", { name: "Create Trip" }).click();

    await expect(pageA).toHaveURL(/\/dashboard\/trips\/[a-f0-9-]+/, {
      timeout: 20_000,
    });
    const tripUrl = pageA.url();
    const tripId = tripUrl.split("/trips/")[1].split("/")[0];

    // Get invitation code from Members page
    await pageA.goto(`/dashboard/trips/${tripId}/members`);
    const inviteCodeEl = pageA.locator("span.font-mono").first();
    await expect(inviteCodeEl).toBeVisible();
    const inviteCode = (await inviteCodeEl.innerText()).trim();

    // User B registers and joins via invitation code
    const contextB = await browser.newContext();
    const pageB = await contextB.newPage();

    await pageB.goto("/register");
    await pageB.getByLabel("Full Name").fill("Amit Patel");
    await pageB.getByLabel("Email Address").fill(userBEmail);
    await pageB.getByLabel("Password", { exact: true }).fill("Password123!");
    await pageB.getByLabel("Confirm Password").fill("Password123!");
    await pageB.locator('input[type="checkbox"]').check();
    await pageB.getByRole("button", { name: "Create Account" }).click();
    await expect(pageB).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    await pageB.goto("/dashboard/join-trip");
    await pageB.getByLabel("Invitation Code").fill(inviteCode);
    await pageB.getByRole("button", { name: "Join Trip" }).click();
    await expect(pageB).toHaveURL(new RegExp(`/dashboard/trips/${tripId}`), {
      timeout: 20_000,
    });

    // User A adds an expense
    await pageA.goto(`/dashboard/trips/${tripId}/expenses`);
    await pageA.getByRole("button", { name: "Add Expense" }).click();
    await pageA.getByPlaceholder("Dinner at Glenary's").fill("Hotel Stay");
    await pageA.getByPlaceholder("2400").fill("4000");
    await pageA.getByRole("button", { name: "Save Expense" }).click();
    await expect(pageA.getByText("Hotel Stay")).toBeVisible();

    // User A checks Balances
    await pageA.goto(`/dashboard/trips/${tripId}/balances`);
    await expect(pageA.getByText("Suggested Simplified Payments")).toBeVisible();

    // User A sends a chat message and User B sees it
    await pageA.goto(`/dashboard/trips/${tripId}/chat`);
    await pageA.getByPlaceholder("Write a message...").fill("Ready for Darjeeling!");
    await pageA.locator('button[type="submit"]').click();
    await expect(pageA.getByText("Ready for Darjeeling!")).toBeVisible();

    await pageB.goto(`/dashboard/trips/${tripId}/chat`);
    await expect(pageB.getByText("Ready for Darjeeling!")).toBeVisible();

    await contextA.close();
    await contextB.close();
  });
});

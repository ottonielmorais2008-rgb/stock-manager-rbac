// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { createFakeApi } from "./fakeApi";

async function runAxe(container: HTMLElement) {
  const results = await axe.run(container, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
    rules: { "color-contrast": { enabled: false } }, // jsdom cannot compute colours; checked in a real browser instead
  });
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
}

async function renderSignedIn(as: "owner.demo@example.com" | "staff.demo@example.com") {
  const fake = createFakeApi(as);
  const download = vi.fn();
  const view = render(<App api={fake.api} download={download} />);
  await screen.findByRole("heading", { level: 1, name: "Stock overview" });
  await screen.findByRole("table", { name: /products, quantities/i });
  return { ...fake, download, ...view };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("sign in", () => {
  it("shows the sign-in page with no accessibility violations", async () => {
    const { container } = render(<App api={createFakeApi().api} />);
    await screen.findByRole("heading", { level: 1, name: /sign in/i });
    expect(await runAxe(container)).toEqual([]);
  });

  it("fills the staff demo details and signs in as staff", async () => {
    const user = userEvent.setup();
    render(<App api={createFakeApi().api} />);
    await user.click(await screen.findByRole("button", { name: "Use staff demo" }));
    expect(screen.getByLabelText("Email")).toHaveProperty("value", "staff.demo@example.com");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Stock overview" })).toBeTruthy();
    expect(screen.getByText("Staff")).toBeTruthy();
  });

  it("shows an error for wrong details and for empty fields", async () => {
    const user = userEvent.setup();
    render(<App api={createFakeApi().api} />);
    await user.click(await screen.findByRole("button", { name: "Sign in" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Enter your email and password");
    await user.type(screen.getByLabelText("Email"), "owner.demo@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Email or password is incorrect."));
  });

  it("explains when an account has no role", async () => {
    render(<App api={createFakeApi("new@example.com").api} />);
    expect(await screen.findByRole("heading", { name: "No access yet" })).toBeTruthy();
  });

  it("explains missing configuration", () => {
    render(<App api={null} />);
    expect(screen.getByRole("alert").textContent).toMatch(/Configuration missing/);
  });
});

describe("owner dashboard", () => {
  it("has no accessibility violations", async () => {
    const { container } = await renderSignedIn("owner.demo@example.com");
    expect(await runAxe(container)).toEqual([]);
  });

  it("lists low-stock alerts, furthest below the threshold first", async () => {
    await renderSignedIn("owner.demo@example.com");
    const alerts = screen.getByRole("region", { name: /low-stock alerts/i });
    expect(within(alerts).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Strong white bread flour: 18 kg left (alert at 25)",
      "Free-range eggs: 3 tray left (alert at 4)",
    ]);
  });

  it("adds a product after showing validation errors", async () => {
    const user = userEvent.setup();
    const { getProducts } = await renderSignedIn("owner.demo@example.com");
    const form = screen.getByRole("form", { name: "Add a product" });
    await user.click(within(form).getByRole("button", { name: "Add product" }));
    expect(within(form).getByLabelText(/^SKU/).getAttribute("aria-invalid")).toBe("true");
    expect(within(form).getByText(/Enter a product name/)).toBeTruthy();

    await user.type(within(form).getByLabelText(/^SKU/), "box-cak");
    await user.type(within(form).getByLabelText("Name"), "Cake boxes");
    await user.type(within(form).getByLabelText("Category"), "Packaging");
    await user.type(within(form).getByLabelText(/^Unit/), "each");
    await user.type(within(form).getByLabelText(/^Low-stock threshold/), "50");
    await user.click(within(form).getByRole("button", { name: "Add product" }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Added Cake boxes."));
    expect(getProducts().find((p) => p.sku === "BOX-CAK")).toMatchObject({ quantity: 0, lowStockThreshold: 50 });
  });

  it("edits a threshold, which updates the alerts", async () => {
    const user = userEvent.setup();
    await renderSignedIn("owner.demo@example.com");
    await user.click(screen.getByRole("button", { name: "Edit Strong white bread flour" }));
    const form = screen.getByRole("form", { name: "Edit Strong white bread flour" });
    const threshold = within(form).getByLabelText(/^Low-stock threshold/);
    await user.clear(threshold);
    await user.type(threshold, "10");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Saved changes to Strong white bread flour."));
    expect(within(screen.getByRole("region", { name: /low-stock alerts/i })).getAllByRole("listitem")).toHaveLength(1);
  });

  it("deletes a product after confirmation", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { getProducts } = await renderSignedIn("owner.demo@example.com");
    await user.click(screen.getByRole("button", { name: "Delete Caster sugar" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Deleted Caster sugar."));
    expect(getProducts().map((p) => p.sku)).not.toContain("SUG-CST");
  });

  it("exports products and movements as CSV", async () => {
    const user = userEvent.setup();
    const { download } = await renderSignedIn("owner.demo@example.com");
    await user.click(screen.getByRole("button", { name: "Download products CSV" }));
    await user.click(screen.getByRole("button", { name: "Download movements CSV" }));
    expect(download).toHaveBeenCalledTimes(2);
    expect(download.mock.calls[0][0]).toMatch(/^products-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(download.mock.calls[0][1]).toContain("FLR-STR,Strong white bread flour");
    expect(download.mock.calls[1][0]).toMatch(/^stock-movements-/);
  });
});

describe("staff dashboard", () => {
  it("has no accessibility violations and no product management controls", async () => {
    const { container } = await renderSignedIn("staff.demo@example.com");
    expect(screen.queryByRole("form", { name: /add a product/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Edit/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Delete/ })).toBeNull();
    expect(await runAxe(container)).toEqual([]);
  });

  it("records a delivery, updating stock, alerts and the audit history", async () => {
    const user = userEvent.setup();
    await renderSignedIn("staff.demo@example.com");
    const form = screen.getByRole("form", { name: "Record a stock movement" });
    await user.selectOptions(within(form).getByLabelText("Product"), "Free-range eggs (3 tray)");
    await user.click(within(form).getByLabelText("Stock in"));
    expect(within(form).getByLabelText<HTMLSelectElement>("Reason").value).toBe("delivery");
    await user.type(within(form).getByLabelText(/^Quantity/), "10");
    await user.type(within(form).getByLabelText("Note (optional)"), "Dairy van");
    await user.click(within(form).getByRole("button", { name: "Record movement" }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Recorded +10 tray of Free-range eggs."));
    const history = screen.getByRole("table", { name: /stock movements/i });
    const row = within(history).getAllByRole("row")[1];
    expect(within(row).getAllByRole("cell").map((c) => c.textContent)).toEqual([
      expect.any(String),
      "Free-range eggs",
      "+10",
      "13",
      "delivery",
      "Dairy van",
      "Sam (staff)",
    ]);
    expect(within(screen.getByRole("region", { name: /low-stock alerts/i })).getAllByRole("listitem")).toHaveLength(1);
  });

  it("blocks taking out more than is in stock and focuses the field", async () => {
    const user = userEvent.setup();
    const { getMovements } = await renderSignedIn("staff.demo@example.com");
    const form = screen.getByRole("form", { name: "Record a stock movement" });
    await user.selectOptions(within(form).getByLabelText("Product"), "Free-range eggs (3 tray)");
    await user.type(within(form).getByLabelText(/^Quantity/), "5");
    await user.click(within(form).getByRole("button", { name: "Record movement" }));
    const amount = within(form).getByLabelText(/^Quantity/);
    expect(amount.getAttribute("aria-invalid")).toBe("true");
    expect(within(form).getByText("Only 3 tray in stock")).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(amount));
    expect(getMovements()).toHaveLength(0);
  });

  it("requires a product and a quantity", async () => {
    const user = userEvent.setup();
    await renderSignedIn("staff.demo@example.com");
    const form = screen.getByRole("form", { name: "Record a stock movement" });
    await user.click(within(form).getByRole("button", { name: "Record movement" }));
    expect(within(form).getByText("Choose a product", { selector: "p" })).toBeTruthy();
    expect(within(form).getByText("Enter a whole number from 1 to 10,000")).toBeTruthy();
  });

  it("signs out back to the sign-in page", async () => {
    const user = userEvent.setup();
    await renderSignedIn("staff.demo@example.com");
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("heading", { level: 1, name: /sign in/i })).toBeTruthy();
  });
});

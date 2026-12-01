import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";

const engines = { chromium, firefox, webkit };
const browserNames = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(engines);
const origin = process.env.GLASS_LAYOUT_ORIGIN ?? "http://127.0.0.1:5173";
const sizes = [
  { width: 320, height: 700, theme: "dark" },
  { width: 390, height: 844, theme: "light" },
  { width: 740, height: 390, theme: "dark" },
  { width: 960, height: 850, theme: "light" },
  { width: 961, height: 850, theme: "dark" },
  { width: 1280, height: 900, theme: "light" },
];

const rows = Array.from({ length: 7 }, (_, index) => ({
  id: index + 1,
  inputValue: "2",
  numericOperator: "<",
  isRequired: false,
}));
const rule = (id, label) => ({ id, label, value_type: "numeric", mode: "simple", rows });
const project = {
  id: 42,
  name: "Glass layout fixture",
  current_step: 2,
  status: "draft",
  step2_definition: {
    inclusion: [
      rule(1, "Numeric criterion"),
      { ...rule(2, "Measurement group"), mode: "advanced", groupName: "Measurement group",
        entries: [{ ...rule(30, "Nested criterion"), entryId: 30 }] },
      ...Array.from({ length: 20 }, (_, index) => rule(index + 3, `Additional measurement ${index + 3}`)),
    ],
    exclusion: [],
  },
};

function near(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) <= 1, `${label} was ${actual}px, expected ${expected}px`);
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function checkOrdinaryPaint(page) {
  await page.goto(`${origin}/login`);
  const auth = page.locator(".auth-page-card");
  await auth.waitFor();
  assert.equal(await auth.evaluate((el) => getComputedStyle(el).overflow), "visible");

  // Use the app's loaded primitives with deterministic surfaces and a plain backdrop.
  await page.evaluate(() => {
    const fixture = document.createElement("div");
    fixture.id = "glass-layout-fixture";
    fixture.style.cssText = "position:fixed; z-index:2147483647; inset:0; padding:48px 24px; background:#ddd; direction:ltr";
    fixture.innerHTML = `<section class="glass card_container container_compact_2xl" style="width:200px">
      <div class="glass" style="border-radius:var(--border-radius-lg); height:30px"></div>
      <div class="glass" style="border-radius:var(--border-radius-lg); height:30px"></div>
      <button class="ui-glass-icon-button" style="--glass-icon-button-size:44px; --glass-icon-button-surface-size:24px" aria-label="Test icon">
        <span class="glass ui-glass-icon-button__inset"></span>
      </button>
    </section>`;
    document.body.append(fixture);
  });

  const card = page.locator("#glass-layout-fixture section");
  const getGeometry = (el) => {
    const box = (node) => node.getBoundingClientRect().toJSON();
    return { card: box(el), surfaces: [...el.children].map(box), target: box(el.lastElementChild),
      circle: box(el.lastElementChild.firstElementChild), scrollWidth: el.scrollWidth, scrollHeight: el.scrollHeight };
  };
  const before = await card.evaluate(getGeometry);
  const [first, second] = before.surfaces;
  near(first.x - before.card.x, 12, "card perimeter inset");
  near(second.top - first.bottom, 12, "surface-to-surface gap");
  near(before.target.width, 44, "icon hit area");
  near(before.circle.width, 24, "painted icon diameter");

  const clips = [
    { x: first.x + 60, y: first.top - 5, width: 60, height: 4 },
    { x: first.x + 60, y: first.bottom + 1, width: 60, height: 5 },
  ];
  const painted = [];
  for (const clip of clips) painted.push(await page.screenshot({ clip, animations: "disabled" }));
  await card.evaluate((el) => {
    for (const surface of el.querySelectorAll(".glass")) {
      surface.style.setProperty("--glass-outer-shadow", "0 0 transparent");
    }
  });
  assert.deepEqual(await card.evaluate(getGeometry), before, "outer elevation leaves layout and scroll extent stable");
  for (const [index, clip] of clips.entries()) {
    const flat = await page.screenshot({ clip, animations: "disabled" });
    assert.notDeepEqual(flat, painted[index], `outer paint reaches the ${index ? "peer gap" : "parent padding"}`);
  }
  await page.locator("#glass-layout-fixture").evaluate((el) => el.remove());
}

async function checkLandingClips(page) {
  await page.goto(`${origin}/`, { waitUntil: "domcontentloaded" });
  const hero = page.locator(".landing-hero");
  await hero.waitFor();
  const styles = await hero.evaluate((el) => ({
    hero: getComputedStyle(el).overflow,
    scene: getComputedStyle(el.querySelector(".landing-hero__track")).overflow,
    foreground: getComputedStyle(el.querySelector(".primary-content-wrapper")).contain,
    material: [".primary-content-wrapper", ".secondary-content-wrapper"].map((selector) => {
      const card = el.querySelector(selector);
      return [card.classList.contains("glass-transparent"), getComputedStyle(card, "::before").boxShadow];
    }),
  }));
  assert.equal(styles.hero, "visible", "the hero allows foreground shadows through");
  assert.equal(styles.scene, "clip", "only the decorative scene is clipped");
  assert.doesNotMatch(styles.foreground, /\b(?:paint|strict|content)\b/, "foreground containment allows shadows through");
  for (const [sharedClass, shadow] of styles.material) {
    assert.ok(sharedClass && shadow.includes("inset"), "landing cards use the shared glass paint layer");
  }
}

async function checkManualOptions(page) {
  const settings = page.getByRole("button", { name: "تنظیمات جستجو", exact: true });
  await settings.click();
  const panel = page.getByRole("dialog", { name: "تنظیمات جستجو", exact: true });
  await panel.getByRole("button", { name: "روش جستجو", exact: true }).click();
  await page.getByRole("option", { name: "دستی", exact: true }).click();
  const fields = panel.locator(".dataset-options__manual-frame");
  await fields.waitFor();
  await page.waitForFunction((el) => getComputedStyle(el).overflow === "visible", await fields.elementHandle());
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
}

async function checkFittingRailShadow(page) {
  const exclusion = page.getByRole("region", { name: "Exclusion Criteria", exact: true });
  const rail = exclusion.locator(".s2-criteria-tabs[data-scroll-fit]");
  await rail.waitFor();
  const clips = await rail.evaluate((el) => [el, el.firstElementChild].map((node) =>
    getComputedStyle(node).overflow));
  assert.deepEqual(clips, ["visible", "visible"], "a fitting rail releases both clips");

  if (page.viewportSize().width !== 961) return;
  const button = exclusion.locator(".s2-add-criteria-tab__surface");
  await rail.scrollIntoViewIfNeeded();
  await settle(page);
  const [railBox, buttonBox] = await Promise.all([rail.boundingBox(), button.boundingBox()]);
  const clip = {
    x: Math.ceil(buttonBox.x + buttonBox.width / 4),
    y: Math.ceil(railBox.y + railBox.height) + 1,
    width: Math.floor(buttonBox.width / 2),
    height: 4,
  };
  const paint = await page.screenshot({ clip, animations: "disabled" });
  await button.evaluate((el) => el.style.setProperty("--glass-outer-shadow", "0 0 transparent"));
  const flat = await page.screenshot({ clip, animations: "disabled" });
  await button.evaluate((el) => el.style.removeProperty("--glass-outer-shadow"));
  assert.notDeepEqual(paint, flat, "Add exclusion casts its shadow past the fitting rail's bottom edge");
}

async function checkCriteria(page, path) {
  await page.goto(`${origin}${path}?project=42`, { waitUntil: "domcontentloaded" });
  if (path === "/portal") {
    // Keep headless WebGL rendering out of the layout check on bundled builds.
    await page.addStyleTag({ content: ".portal-finder__scene { display: none; }" });
    const dataCard = page.locator(".data-card").first();
    await dataCard.waitFor();
    const paint = await dataCard.evaluate((el) => {
      const style = getComputedStyle(el);
      return { padding: parseFloat(style.paddingInlineStart), overflow: style.overflow };
    });
    near(paint.padding, 24, "Portal card perimeter inset");
    assert.equal(paint.overflow, "visible");
    if (page.viewportSize().width === 390) await checkManualOptions(page);
    await page.locator("#database").press("Enter");
  }
  await checkFittingRailShadow(page);
  const panel = page.getByRole("region", { name: "Inclusion Criteria", exact: true });
  for (const label of ["Numeric criterion", "Measurement group"]) {
    await panel.getByRole("button", { name: label, exact: true }).click();
    await panel.getByRole("button", { name: `Expand ${label}`, exact: true }).click();
  }
  const material = await panel.evaluate((el) => {
    const css = (selector, pseudo) => getComputedStyle(el.querySelector(selector), pseudo);
    const add = css(".s2-add-criteria-tab__surface");
    const icon = css(".s2-add-criteria-tab__icon");
    const submit = css(".s2-adv-group__footer .blue-glass, .s2-adv-group .s2-criteria-window__btn.blue-glass");
    const outerRim = css(".s2-adv-group", "::before");
    const innerRim = css(".s2-criteria-window--mini", "::after");
    const neutralRim = css(".s2-criteria-window:not(.s2-criteria-window--advanced, .s2-criteria-window--mini)", "::before");
    return {
      addColor: add.getPropertyValue("--glass-shadow-color").trim(),
      submitColor: submit.getPropertyValue("--glass-shadow-color").trim(),
      addShadow: add.boxShadow,
      submitShadow: submit.boxShadow,
      iconShadow: icon.boxShadow,
      outerRim: [outerRim.backgroundImage, outerRim.maskImage, outerRim.paddingTop],
      innerRim: [innerRim.backgroundImage, innerRim.maskImage, innerRim.paddingTop],
      neutralRim: [neutralRim.backgroundImage, neutralRim.maskImage, neutralRim.paddingTop],
    };
  });
  assert.ok(material.addColor, "Add uses the material's own shadow color");
  assert.equal(material.addColor, material.submitColor, "Add and Submit share the blue shadow color");
  assert.match(material.submitShadow, /0px 8px 20px/, "the blue material uses its full outer shadow");
  assert.equal(material.addShadow, material.submitShadow, "Add and Submit share the full blue shadow");
  assert.equal(material.iconShadow, material.submitShadow, "the plus uses the same blue glass shadows");
  const exclusion = page.getByRole("region", { name: "Exclusion Criteria", exact: true });
  const exclusionAddShadow = await exclusion.locator(".s2-add-criteria-tab__surface").evaluate((el) => getComputedStyle(el).boxShadow);
  assert.equal(exclusionAddShadow, material.submitShadow, "Add exclusion shares the full blue shadow");
  assert.notEqual(material.outerRim[1], "none", "the opal group paints a masked rim");
  assert.deepEqual(material.outerRim, material.neutralRim, "neutral and opal glass use the same theme rim");
  assert.deepEqual(material.innerRim, material.outerRim, "the nested window uses the same rim treatment");
  const windows = panel.getByRole("region", { name: "Inclusion rules" });
  const stack = windows.locator(".container-scroll-stack").first();
  await settle(page);
  const inspect = (el) => {
    const rect = (node) => node.getBoundingClientRect().toJSON();
    const tabs = el.querySelector(":scope > .s2-criteria-scroll-frame > .s2-criteria-tabs");
    const list = el.querySelector(".s2-criteria-windows");
    const tabBox = rect(tabs);
    return {
      shell: rect(el), tabsFrame: rect(tabs.parentElement), tabBox,
      windowsFrame: rect(list.parentElement), list: rect(list),
      stack: rect(list.firstElementChild),
      first: rect(list.firstElementChild.firstElementChild),
      last: rect(list.firstElementChild.lastElementChild),
      tabsRadius: parseFloat(getComputedStyle(tabs.parentElement).borderTopLeftRadius),
      clipRadius: parseFloat(getComputedStyle(tabs).borderTopLeftRadius),
      windowClipRadius: parseFloat(getComputedStyle(list).borderTopLeftRadius),
      rows: new Set([...tabs.firstElementChild.children].map(rect)
        .filter((tab) => tab.bottom <= tabBox.bottom - 8 + 0.1).map((tab) => tab.top)).size,
      scrollHeight: list.scrollHeight, scrollTop: list.scrollTop,
    };
  };
  await panel.locator(":scope > .s2-criteria-scroll-frame .s2-criteria-tabs").evaluate((el) => { el.scrollTop = 0; });
  await windows.evaluate((el) => { el.scrollTop = 0; });
  const first = await panel.evaluate(inspect);
  near(first.first.x - first.shell.x, 24, "criteria left inset");
  near(first.shell.right - first.first.right, 24, "criteria right inset");
  near(first.first.top - first.tabsFrame.bottom, 24, "space between rail and card");
  near(first.tabBox.right, first.list.right, "aligned scrollbar viewport edges");
  near(first.tabsRadius, 28, "tab frame radius");
  near(first.clipRadius, 40, "concentric paint clip radius");
  near(first.windowClipRadius, first.clipRadius, "tabs and windows use the same rounded clip");
  assert.ok(first.first.left - first.stack.left >= 5.5, "left paint clearance after the native gutter");
  assert.ok(first.stack.right - first.first.right >= 5.5, "right paint clearance after the native gutter");
  const actions = panel.locator(".s2-criteria-tab--selected .s2-criteria-tab__actions").first();
  const actionPaint = await actions.evaluate((el) => ({
    overflow: getComputedStyle(el).overflow,
    icon: getComputedStyle(el.querySelector(".ui-glass-icon-button__inset")).clipPath,
  }));
  assert.deepEqual(actionPaint, { overflow: "visible", icon: "none" }, "selected actions can paint between icons");
  assert.equal(first.rows, 3, "three full tab rows");
  assert.ok(first.scrollHeight > first.list.height, "rules overflow the viewport");
  assert.equal(await windows.getAttribute("data-scroll-fit"), null, "an overflowing window keeps its clip");

  await page.mouse.move(-1, -1);
  const scrollbarColors = await windows.evaluate((el) => {
    const root = document.documentElement;
    const scrollbarColor = (node) => CSS.supports("-moz-appearance", "none")
      ? getComputedStyle(node).scrollbarColor
      : getComputedStyle(node, "::-webkit-scrollbar-thumb").backgroundColor;
    const touchThumb = el.nextElementSibling.firstElementChild;
    return {
      page: scrollbarColor(root),
      rules: scrollbarColor(el),
      ruleList: scrollbarColor(el.querySelector(".s2-criteria-window__body")),
      touch: matchMedia("(hover: none) and (pointer: coarse)").matches
        ? getComputedStyle(touchThumb).backgroundColor
        : null,
      standard: getComputedStyle(root).getPropertyValue("--scrollbar-thumb-color").trim(),
    };
  });
  assert.ok(scrollbarColors.page.startsWith(scrollbarColors.standard), "page scrollbar uses the standard color");
  assert.equal(scrollbarColors.rules, scrollbarColors.page, "page and criteria scrollbars share a color");
  assert.equal(scrollbarColors.ruleList, scrollbarColors.page, "nested rule scrollbars share the page color");
  if (scrollbarColors.touch) assert.equal(scrollbarColors.touch, scrollbarColors.standard, "touch indicators share the standard color");

  if (page.viewportSize().width === 390) {
    await windows.scrollIntoViewIfNeeded();
    const clip = await windows.evaluate((el) => {
      const { left, width, bottom } = el.parentElement.getBoundingClientRect();
      return {
        x: Math.ceil(left + width / 4),
        y: Math.ceil(bottom + 2),
        width: Math.floor(width / 2),
        height: 8,
      };
    });
    const paint = await page.screenshot({ clip });
    await windows.evaluate((el) => { el.style.opacity = "0"; });
    const empty = await page.screenshot({ clip });
    await windows.evaluate((el) => { el.style.removeProperty("opacity"); });
    assert.deepEqual(paint, empty, "overflowing cards leave the panel's bottom padding clear");
  }

  await windows.focus();
  await page.keyboard.press("End");
  await page.waitForFunction(() => {
    const el = document.querySelector(".s2-criteria-windows");
    return el.hasAttribute("data-scroll-before") && !el.hasAttribute("data-scroll-after");
  });
  await windows.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await settle(page);
  const end = await panel.evaluate(inspect);
  near(end.shell.bottom - end.last.bottom, 24, "last surface bottom inset");
  await stack.evaluate((el) => {
    for (const surface of el.querySelectorAll(".s2-criteria-window")) {
      surface.style.setProperty("--glass-outer-shadow", "0 0 transparent");
    }
  });
  const flat = await panel.evaluate(inspect);
  assert.equal(flat.scrollHeight, end.scrollHeight, "outer elevation leaves the scroll extent stable");
  for (const name of ["shell", "tabsFrame", "windowsFrame", "first", "last"]) {
    for (const edge of ["top", "left", "width", "height"]) {
      near(flat[name][edge], end[name][edge], `${name} ${edge} with the outer shadow disabled`);
    }
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
}

for (const name of browserNames) {
  assert.ok(engines[name], `Unknown browser '${name}'`);
  const executablePath = process.env[`GLASS_LAYOUT_${name.toUpperCase()}_EXECUTABLE`];
  const browser = await engines[name].launch({
    executablePath,
    ...(name === "chromium" ? { ignoreDefaultArgs: ["--hide-scrollbars"] } : {}),
  });

  try {
    for (const { width, height, theme } of sizes) {
      const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme,
        reducedMotion: "reduce", hasTouch: width <= 740, isMobile: name !== "firefox" && width <= 740 });
      await context.addInitScript((theme) => { localStorage.setItem("theme", theme); }, theme);
      await context.route((url) => url.origin !== origin, (route) => route.abort());
      await context.route("**/HarmonicDensity.jsx*", (route) => route.fulfill({
        contentType: "text/javascript", body: "export function HarmonicDensity() { return null }",
      }));
      await context.route(`${origin}/api/**`, (route) => route.fulfill({
        json: /\/projects\/42\/(?:step\/)?$/.test(new URL(route.request().url()).pathname) ? project : [],
      }));

      try {
        const page = await context.newPage();
        page.setDefaultTimeout(10000);
        if (width === 320 || width === 1280) await checkOrdinaryPaint(page);
        if (width === 390 || width === 1280) await checkLandingClips(page);
        await checkCriteria(page, width === 390 || width === 1280 ? "/portal" : "/dataset");
        console.log(`${name} ${width}×${height} ${theme} passed`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}

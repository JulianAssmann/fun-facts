import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
let browser, server;
before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    server: { host: "127.0.0.1", hmr: false, watch: null },
    resolve: { alias: { peerjs: fileURLToPath(new URL("./peer.js", import.meta.url)) } },
  });
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

test("all body and accessory combinations fit the mobile character editor", async (t) => {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.addInitScript(() => {
    localStorage.setItem("funfacts-settings", JSON.stringify({ look: 0, language: "en" }));
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator(".cast").click();
  const dialog = page.locator("#looks");
  await dialog.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const nextBody = dialog.locator("#parts > div").nth(0).locator("button").last();
  const nextExtra = dialog.locator("#parts > div").nth(4).locator("button").last();
  const [bodies, extras] = await page.evaluate(async () => {
    const { PARTS } = await import("/src/creature/look.ts");
    return [PARTS[0].count, PARTS[4].count];
  });
  for (let body = 0; body < bodies; body++) {
    for (let extra = 0; extra < extras; extra++) {
      const bounds = await dialog.evaluate((el, extra) => {
        const svg = el.querySelector(".creature svg");
        const art = svg.getBBox();
        const scale = svg.getScreenCTM();
        const top = new DOMPoint(art.x, art.y - 3).matrixTransform(scale).y;
        const bottom = new DOMPoint(art.x + art.width, art.y + art.height + 3).matrixTransform(scale).y;
        // Check the actual drawn geometry rather than only the outer bounding boxes.
        // Every physical accessory should touch the body; a halo intentionally floats.
        const bodyPath = svg.querySelector(":scope > path");
        const accessory = extra > 0 ? svg.lastElementChild : null;
        const contact = [false, false];
        const inverse = scale.inverse();
        for (const shape of accessory?.querySelectorAll("path, circle, ellipse") ?? []) {
          const toBody = inverse.multiply(shape.getScreenCTM());
          const box = shape.getBBox();
          for (let x = box.x - 1; x <= box.x + box.width + 1; x += 2) {
            for (let y = box.y - 1; y <= box.y + box.height + 1; y += 2) {
              const point = new DOMPoint(x, y);
              if (!shape.isPointInFill(point) && !shape.isPointInStroke(point)) continue;
              const onBody = point.matrixTransform(toBody);
              if (bodyPath.isPointInFill(onBody)) contact[onBody.x < 50 ? 0 : 1] = true;
            }
          }
        }
        return {
          top,
          bottom,
          contact,
          titleBottom: el.querySelector("h2").getBoundingClientRect().bottom,
          controlsTop: el.querySelector("#parts").getBoundingClientRect().top,
          // No fitted accessory should exceed the space reserved for hats in the crew/board.
          hatTop: art.y,
          left: art.x,
          right: art.x + art.width,
        };
      }, extra);
      const combination = `body ${body}, accessory ${extra}`;
      assert.ok(bounds.top >= bounds.titleBottom, `${combination}: artwork overlaps title`);
      assert.ok(bounds.bottom <= bounds.controlsTop, `${combination}: artwork overlaps controls`);
      assert.ok(bounds.hatTop >= -20, `${combination}: hat too tall for compact rows`);
      assert.ok(bounds.left >= -4 && bounds.right <= 104, `${combination}: artwork exceeds avatar width`);
      if (extra === 9) assert.deepEqual(bounds.contact, [false, false], `${combination}: halo touches body`);
      else if (extra === 7 || extra === 8)
        assert.deepEqual(bounds.contact, [true, true], `${combination}: accessory detached on one side`);
      else if (extra > 0) assert.ok(bounds.contact.some(Boolean), `${combination}: accessory detached`);
      await nextExtra.click();
    }
    await nextBody.click();
  }
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("funfacts-settings")).look), 0);
  await dialog.locator("#done").click();
  await dialog.waitFor({ state: "hidden" });
});

test("the explainer teaches regular placement first, with optional first-player practice", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.goto(server.resolvedUrls.local[0]);
  await page.click(".welcome button.link");
  const demo = page.locator("#tutorial");
  const action = demo.locator(".demoActions .primary");
  const board = demo.locator("#practiceBoard.lineBoard");
  const mine = board.locator(".mine");
  const input = demo.locator("#practiceAnswer input");
  const lock = demo.locator("#practiceAnswer button");
  const row = (name) => board.locator(".tag").filter({ hasText: name });
  const order = () =>
    board
      .locator(".tag")
      .evaluateAll((rows) =>
        rows.sort((a, b) => a.offsetTop - b.offsetTop).map((tag) => tag.querySelector(".name").textContent),
      );
  const checkScore = async (points) => {
    await page.waitForFunction(
      (points) => document.querySelectorAll("#practiceBoard .right").length === points,
      points,
    );
    assert.equal(await demo.locator(".demoScore strong").innerText(), points + " / 4");
    await action.click();
    await demo.locator('[data-step="6"]').waitFor();
  };

  await demo.locator('[data-step="1"]').waitFor();
  const question = await demo.locator(".demoExample > strong").innerText();
  await action.click();
  await input.fill("no");
  await lock.click();
  await demo.locator("#practiceAnswer [role=alert]").waitFor();
  await input.fill("8");
  await lock.click();
  await mine.waitFor();
  await page.evaluate(() => document.fonts.ready);

  // The default is a later turn: the three other names are already in the line.
  assert.deepEqual(await board.locator(".tag b").allTextContents(), ["?", "?", "?", "•••"]);
  assert.equal(await mine.locator(".privateNumber").count(), 1);
  assert.equal(await mine.evaluate((el) => el.classList.contains("tray")), true);
  assert.equal(await action.isEnabled(), false);
  await mine.locator(".privateNumber").click();
  assert.equal(await mine.locator("b").innerText(), "8");
  await mine.locator(".privateNumber").click();
  const from = await mine.boundingBox();
  const sam = await row("Sam").boundingBox();
  const x = from.x + from.width / 2;
  await page.mouse.move(x, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, sam.y + sam.height - 2);
  await board.locator(".dropTarget").waitFor();
  await page.mouse.up();
  await board.locator(".dropTarget").waitFor({ state: "detached" });
  const misplaced = await order();
  assert.deepEqual(misplaced.slice(0, 3), ["Alex", "Kim", "Sam"]);
  await action.click();
  await demo.locator('[data-step="4"]').waitFor();
  assert.equal(await mine.count(), 0, "a later player cannot make the final move");
  assert.equal(await row("Alex").evaluate((el) => el.classList.contains("ghost")), true);
  assert.deepEqual(await board.locator(".tag b").allTextContents(), ["?", "?", "?", "?"]);
  await board.locator(".scriptedDrag").filter({ hasText: "Alex" }).waitFor();
  await board.locator(".dropTarget").waitFor();
  assert.equal(await action.isEnabled(), false);
  await action.click();
  await row("Alex").locator(".flip").waitFor();
  assert.equal(await board.locator(".flip").count(), 1);
  assert.equal(await row("Sam").locator("b").innerText(), "?");
  await board.locator(".wrong").waitFor();
  await checkScore(3);

  // On retry, choose the gap between Kim and Sam. Alex makes the same final move.
  await demo.locator(".demoAgain").click();
  await mine.waitFor();
  assert.equal(await mine.evaluate((el) => el.classList.contains("tray")), true);
  for (let i = 0; i < 2; i++) await mine.press("ArrowUp");
  const original = await order();
  assert.deepEqual([original[0], original[1], original[3]], ["Alex", "Kim", "Sam"]);
  await action.click();
  await demo.locator('[data-step="4"]').waitFor();
  await board.locator(".scriptedDrag").waitFor();
  await page.waitForFunction(() => !document.querySelector(".demoActions .primary").disabled);
  assert.deepEqual(await order(), [original[1], original[2], original[3], "Alex"]);
  assert.deepEqual(await board.locator(".tag b").allTextContents(), ["?", "?", "?", "?"]);
  await action.click();
  await checkScore(4);

  // The player can optionally practice asking first in a fresh example round.
  await demo.locator(".demoOtherRole").click();
  await demo.locator('[data-step="1"]').waitFor();
  assert.notEqual(await demo.locator(".demoExample > strong").innerText(), question);
  await action.click();
  await lock.click();
  await mine.waitFor();
  assert.deepEqual(await board.locator(".tag b").allTextContents(), ["•••"]);
  await action.click();
  await row("Alex").waitFor();
  assert.equal(await board.locator(".tag").count(), 2);
  assert.deepEqual(await board.locator(".tag b").allTextContents(), ["?", "?"]);
  await row("Sam").waitFor();
  assert.equal(await board.locator(".tag").count(), 4);
  await action.click();
  await demo.locator('[data-step="4"]').waitFor();
  await mine.waitFor();
  assert.deepEqual(await board.locator(".tag b").allTextContents(), ["?", "?", "?", "•••"]);
  const stayLabel = await action.innerText();
  await mine.press("ArrowUp");
  assert.notEqual(await action.innerText(), stayLabel);
  await action.click();
  await checkScore(4);

  // Equal values belong in the same correctly ordered sequence. Staying is also valid.
  await demo.locator(".demoAgain").click();
  await demo.locator(".demoBack").click();
  await demo.locator(".demoBack").click();
  await input.fill("6");
  await lock.click();
  await action.click();
  await row("Sam").waitFor();
  await action.click();
  assert.equal(await action.innerText(), stayLabel);
  await action.click();
  await checkScore(4);
  assert.equal(await board.locator(".wrong").count(), 0);
  await action.click();
  await demo.waitFor({ state: "hidden" });
  await page.click(".welcome button.link");
  await demo.locator('[data-step="1"]').waitFor();
  assert.equal(
    await demo.locator(".demoExample > strong").innerText(),
    question,
    "the default is restored when reopened",
  );
  await page.keyboard.press("Escape");
  await demo.waitFor({ state: "hidden" });
});

test("creatures follow the mouse only when motion is enabled and motion settings persist", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" });
  t.after(() => page.close());
  await page.addInitScript(() => {
    localStorage.setItem("funfacts-settings", JSON.stringify({ look: 0, language: "en" }));
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator(".cast").click();
  const dialog = page.locator("#looks");
  await dialog.waitFor();
  const svg = dialog.locator(".creature svg");
  const eye = svg.locator(".creaturePupil").first();
  const option = dialog.getByRole("checkbox");
  assert.ok(await option.isChecked());
  const rect = await svg.boundingBox();
  await page.mouse.move(rect.x - 55, rect.y + rect.height / 2);
  await page.waitForFunction(() => {
    const pupil = document.querySelector("#looks .creaturePupil");
    return new DOMMatrix(getComputedStyle(pupil).transform).m41 < -2;
  });
  await page.mouse.move(rect.x + rect.width + 55, rect.y + rect.height / 2);
  await page.waitForFunction(() => {
    const pupil = document.querySelector("#looks .creaturePupil");
    return new DOMMatrix(getComputedStyle(pupil).transform).m41 > 3;
  });
  await option.uncheck();
  await page.waitForFunction(() => document.documentElement.dataset.creatureMotion === "off");
  await page.mouse.move(rect.x - 55, rect.y + rect.height / 2);
  assert.equal(await svg.getAttribute("data-tracking"), null);
  await page.waitForFunction(() => {
    const pupil = document.querySelector("#looks .creaturePupil");
    return Math.abs(new DOMMatrix(getComputedStyle(pupil).transform).m41 - 2) < 0.001;
  });
  await page.reload();
  await page.locator(".cast").click();
  assert.equal(await option.isChecked(), false);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await option.check();
  await page.mouse.move(rect.x - 55, rect.y + rect.height / 2);
  assert.equal(await svg.getAttribute("data-tracking"), null);
  assert.equal(await eye.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41), 2);
});

test("reveal reactions celebrate correct rows and gently frown at outliers without leaking results", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" });
  t.after(() => page.close());
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator(".welcome button.link").click();
  const demo = page.locator("#tutorial");
  const action = demo.locator(".demoActions .primary");
  const board = demo.locator("#practiceBoard");
  await action.click();
  await demo.locator("#practiceAnswer input").fill("8");
  await demo.locator("#practiceAnswer button").click();
  await board.locator(".mine").press("ArrowUp"); // deliberately place 8 below 5
  assert.equal(await board.locator("[data-reaction]").count(), 0);
  await action.click();
  await page.waitForFunction(() => !document.querySelector(".demoActions .primary").disabled);
  await action.click();
  await board.locator(".flip").first().waitFor();
  assert.equal(await board.locator("[data-reaction]").count(), 0);
  const sad = board.locator(".wrong .creature[data-reaction=sad]").first();
  const happy = board.locator(".right .creature[data-reaction=happy]").first();
  await sad.waitFor();
  assert.equal(await sad.locator(".creatureReaction").isVisible(), true);
  assert.match(await sad.locator("svg").evaluate((el) => getComputedStyle(el).animationName), /creature-sigh/);
  await happy.waitFor();
  assert.equal(await happy.locator(".creatureReaction").isVisible(), true);
  assert.match(await happy.locator("svg").evaluate((el) => getComputedStyle(el).animationName), /creature-cheer/);
  // Reduced motion still shows the expression, with no autonomous movement.
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await happy.locator("svg").evaluate((el) => getComputedStyle(el).animationName), "none");
  assert.equal(await happy.locator(".creatureReaction").isVisible(), true);
  await page.evaluate(async () => {
    const { setCreatureMotion } = await import("/src/creature/motion.ts");
    setCreatureMotion(false);
  });
  await happy.locator(".creatureReaction").waitFor({ state: "hidden" });
  assert.equal(await happy.locator(".creatureMouth").isVisible(), true);
});

test("Alex visibly drags to a different position for all four placements", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" });
  t.after(() => page.close());
  await page.goto(server.resolvedUrls.local[0]);
  await page.click(".welcome button.link");
  const demo = page.locator("#tutorial");
  const action = demo.locator(".demoActions .primary");
  const board = demo.locator("#practiceBoard");
  const mine = board.locator(".mine");
  const order = () =>
    board
      .locator(".tag")
      .evaluateAll((rows) =>
        rows.sort((a, b) => a.offsetTop - b.offsetTop).map((tag) => tag.querySelector(".name").textContent),
      );
  await action.click();
  await demo.locator("#practiceAnswer button").click();
  await page.evaluate(() => document.fonts.ready);
  for (let position = 0; position <= 3; position++) {
    await mine.waitFor();
    for (let i = 0; i < 4 - position; i++) await mine.press("ArrowUp");
    const before = await order();
    assert.notEqual(before[3], "Alex");
    await action.click();
    await board.locator(".scriptedDrag").filter({ hasText: "Alex" }).waitFor();
    await board.locator(".dropTarget").waitFor();
    assert.equal(await mine.count(), 0);
    assert.equal(await action.isEnabled(), false);
    await page.waitForFunction(() => {
      const row = document.querySelector("#practiceBoard .scriptedDrag");
      return row
        ?.getAnimations()
        .some(
          (animation) =>
            animation.playState === "running" &&
            animation.effect.getKeyframes().some((keyframe) => keyframe.transform?.includes("translateY")),
        );
    });
    await page.waitForFunction(() => !document.querySelector(".demoActions .primary").disabled);
    assert.deepEqual(await order(), [...before.filter((name) => name !== "Alex"), "Alex"]);
    assert.equal(await board.locator(".scriptedDrag, .dropTarget").count(), 0);
    assert.deepEqual(await board.locator(".tag b").allTextContents(), ["?", "?", "?", "?"]);
    // Returning before the reveal resets the preview and allows a different example placement.
    await demo.locator(".demoBack").click();
  }
  await page.keyboard.press("Escape");
  await demo.waitFor({ state: "hidden" });
});

for (const n of [2, 4, 8, 12])
  test(n + " players complete a round and retain the same score", async (t) => {
    const ps = [],
      errors = [];
    t.after(async () => Promise.all(ps.map((p) => p.close())));
    const peers = new Map(),
      links = new Map(),
      post = (i, id, k, data) =>
        setTimeout(() => ps[i].evaluate((a) => window.incoming(...a), [id, k, data]).catch(() => {}), 10);
    function rpc(i, op, id, data) {
      const key = i + ":" + id;
      if (op === "create") {
        const name = data || key;
        if (peers.has(name)) post(i, id, "error", { type: "unavailable-id" });
        else {
          peers.set(name, [i, id]);
          post(i, id, "open");
        }
      } else if (op === "connect") {
        const [name, l] = data;
        if (!peers.has(name)) return void post(i, id, "error", { type: "unavailable" });
        const [j, jid] = peers.get(name),
          r = "from" + i + l;
        links.set(i + ":" + l, [j, r]);
        links.set(j + ":" + r, [i, l]);
        post(j, jid, "connection", r);
        post(j, r, "open");
        post(i, l, "open");
      } else if (op === "send" && links.has(key)) post(...links.get(key), "data", data);
      else if (op === "destroy") {
        for (const [k, [j, jid]] of peers) if (j === i && jid === id) peers.delete(k);
      } else if (op === "close" && links.has(key)) {
        post(...links.get(key), "close");
        links.delete(key);
      }
    }
    async function add(i) {
      const p = (ps[i] = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        reducedMotion: "reduce",
      }));
      p.setDefaultTimeout(15000);
      p.on("pageerror", (err) => errors.push(err));
      await p.addInitScript((i) => {
        if (!sessionStorage.getItem("funfacts-session"))
          sessionStorage.setItem("funfacts-session", JSON.stringify({ me: "p" + String(i).padStart(8, "0") }));
        localStorage.setItem("funfacts-intro", "true");
        localStorage.setItem("funfacts-settings", JSON.stringify({ name: "Guest " + (i + 1) }));
      }, i);
      await p.exposeFunction("rpc", (...args) => rpc(i, ...args));
      await p.goto(server.resolvedUrls.local[0] + "#browser" + n);
      return p;
    }
    const a = await add(0);
    await a.waitForSelector("#many");
    await Promise.all(Array.from({ length: n - 1 }, (_, i) => add(i + 1)));
    await a.waitForFunction((n) => document.querySelectorAll("#crew button").length === n, n);
    const guest = ps[1];
    await guest.locator("#crew button").filter({ hasText: "Guest 1" }).locator(".crewAdmin").waitFor();
    assert.equal(await guest.locator("#bar .adminBadge").count(), 0);
    assert.equal(await guest.locator("#crew .crewAdmin").count(), 1);
    await a.click("#go");
    await a.fill("#idea", "How many countries?");
    await a.click("#suggest");
    await Promise.all(
      ps.map(async (p, i) => {
        await p.fill("#num", String(n - i));
        await p.click("#lock");
      }),
    );
    await a.waitForFunction((n) => document.querySelectorAll(".ready").length === n, n);
    await a.click("#go");
    for (let i = 0; i < n; i++) {
      const p = ps[i];
      if (i > 0) {
        await p.waitForSelector("#up");
        assert.equal(await p.locator("#bar .adminBadge").count(), 0);
        await p.click("#up");
      }
      await p.click("#go");
    }
    await a.waitForSelector(".mine");
    await a.click("#go");
    await a.waitForSelector("#go");
    await a.click("#go");
    await Promise.all(
      ps.map(async (p) => {
        await p.waitForFunction(() => JSON.parse(sessionStorage.getItem("funfacts-session")).game.phase === "ask");
        const game = await p.evaluate(() => JSON.parse(sessionStorage.getItem("funfacts-session")).game);
        assert.equal(game.history[0][0], n);
        assert.equal(game.history[0][1], n);
      }),
    );
    if (n === 2) {
      await a.click("#manage");
      const promote = a.locator("#people li:first-child button:first-child");
      const confirmation = a.locator("#manager #promote");
      const originalAdmin = await a.evaluate(() => JSON.parse(sessionStorage.getItem("funfacts-session")).game.admin);
      const gameState = async (p) => p.evaluate(() => JSON.parse(sessionStorage.getItem("funfacts-session")).game);
      await promote.click();
      await confirmation.waitFor();
      assert.equal(await a.locator("#manager #spare").evaluate((el) => el === document.activeElement), true);
      assert.equal((await gameState(a)).admin, originalAdmin);
      assert.equal((await gameState(guest)).admin, originalAdmin);
      // Cancel returns to the player list without transferring the role.
      await a.click("#manager #spare");
      await promote.waitFor();
      assert.equal(await promote.evaluate((el) => el === document.activeElement), true);
      assert.equal((await gameState(a)).admin, originalAdmin);
      await promote.click();
      await a.keyboard.press("Escape");
      await a.locator("#manager").waitFor({ state: "hidden" });
      assert.equal((await gameState(a)).admin, originalAdmin);
      await a.click("#manage");
      await promote.click();
      const beforeTransfer = await gameState(a);
      await confirmation.click();
      await guest.waitForSelector("#manage");
      await a.locator("#crew button").filter({ hasText: "Guest 2" }).locator(".crewAdmin").waitFor();
      assert.equal(await a.locator("#bar .adminBadge").count(), 0);
      assert.equal(await a.locator("#crew .crewAdmin").count(), 1);
      assert.equal(await guest.locator("#crew .crewAdmin").count(), 0);
      assert.equal(await a.locator("#manage").count(), 0);
      const afterTransfer = await gameState(a);
      assert.notEqual(afterTransfer.admin, originalAdmin);
      assert.deepEqual(afterTransfer.history, beforeTransfer.history);
      assert.deepEqual(afterTransfer.players, beforeTransfer.players);
      assert.equal(afterTransfer.phase, beforeTransfer.phase);
    }
    if (n === 4) {
      await a.evaluate(() => {
        Object.defineProperty(document, "hidden", { value: true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      const follower = ps[1];
      await follower.waitForSelector(".recovery");
      assert.equal(await follower.locator("#leave,#take").count(), 0);
      await follower.waitForSelector(".recovery", { state: "detached" });
      assert.equal(
        await follower.evaluate(() => JSON.parse(sessionStorage.getItem("funfacts-session")).game.history[0][0]),
        4,
      );
    }
    assert.deepEqual(errors, []);
  });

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

test("practice uses the placement board with one moving target", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.goto(server.resolvedUrls.local[0]);
  await page.click(".welcome button.link");
  const board = page.locator("#practiceBoard.lineBoard");
  const mine = board.locator(".mine");
  await mine.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const from = await mine.boundingBox();
  const first = await board.locator(".tag").first().boundingBox();
  const x = from.x + from.width / 2;
  await page.mouse.move(x, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, first.y + first.height - 2);
  await board.locator(".dropTarget").waitFor();
  await page.mouse.up();
  await board.locator(".dropTarget").waitFor({ state: "detached" });
  await page.click(".demoActions .primary");
  await board.locator(".right").waitFor();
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
      await p.goto(server.resolvedUrls.local[0] + (i === n ? "?screen=1" : "") + "#browser" + n);
      return p;
    }
    const a = await add(0);
    await a.waitForSelector("#many");
    await Promise.all(Array.from({ length: n - 1 }, (_, i) => add(i + 1)));
    const display = n === 2 ? await add(n) : null;
    if (display) {
      await display.waitForSelector(".tvInvite");
      await display.locator(".tvCrew > div").filter({ hasText: "Guest 1" }).locator(".tvAdmin").waitFor();
      assert.equal(await display.locator(".tvBar .tvAdmin").count(), 0);
      await display.waitForFunction(() => document.querySelectorAll(".tvCrew strong").length === 2);
      assert.equal(await a.locator("#crew button").count(), n);
      await a.click(".gameOptions input");
    }
    await a.waitForFunction((n) => document.querySelectorAll("#crew button").length === n, n);
    const guest = ps[1];
    await guest.locator("#crew button").filter({ hasText: "Guest 1" }).locator(".crewAdmin").waitFor();
    assert.equal(await guest.locator("#bar .adminBadge").count(), 0);
    assert.equal(await guest.locator("#crew .crewAdmin").count(), 1);
    await a.click("#go");
    await a.fill("#idea", "How many countries?");
    await a.click("#suggest");
    await Promise.all(
      ps.slice(0, n).map(async (p, i) => {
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
    if (display) {
      await display.waitForSelector(".tvLine b");
      await display.waitForFunction(() => document.querySelectorAll(".tvLine b").length === 2);
      assert.deepEqual(await display.locator(".tvLine b").allTextContents(), ["?", "?"]);
      await a.click("#go");
      await a.click(".reactBar button:first-child");
      await display.waitForSelector(".cheers");
      assert.deepEqual(await display.locator(".tvLine b").allTextContents(), ["?", "1"]);
      await a.click("#go");
      await a.click("#go");
      await display.waitForSelector(".hit");
      assert.deepEqual(await display.locator(".tvLine b").allTextContents(), ["2", "1"]);
    }
    await a.waitForSelector("#go");
    await a.click("#go");
    await Promise.all(
      ps.slice(0, n).map(async (p) => {
        await p.waitForFunction(() => JSON.parse(sessionStorage.getItem("funfacts-session")).game.phase === "ask");
        const game = await p.evaluate(() => JSON.parse(sessionStorage.getItem("funfacts-session")).game);
        assert.equal(game.history[0][0], n);
        assert.equal(game.history[0][1], n);
      }),
    );
    if (n === 2) {
      await a.click("#manage");
      await a.click("#people li:first-child button:first-child");
      await guest.waitForSelector("#manage");
      await a.locator("#crew button").filter({ hasText: "Guest 2" }).locator(".crewAdmin").waitFor();
      assert.equal(await a.locator("#bar .adminBadge").count(), 0);
      assert.equal(await a.locator("#crew .crewAdmin").count(), 1);
      assert.equal(await guest.locator("#crew .crewAdmin").count(), 0);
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

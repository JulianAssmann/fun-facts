// Which room this page belongs to, and its optional password.
//
// The room code is in the address after the #; without one, show the welcome screen. "lock-" marks a room with a
// password. The password is never sent: the room's real id is derived from password and code, so the link
// alone doesn't say where to connect. A wrong password leads to an empty room.

import { tabStorage } from "../storage";

const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"; // without look-alikes such as l and 1
const ITERATIONS = 300000;

const randomCode = () =>
  [...crypto.getRandomValues(new Uint8Array(8))].map((byte) => LETTERS[byte % LETTERS.length]).join("");
const codeFromAddress = () => location.hash.slice(1).toLowerCase();
const keyFor = (code: string) => "funfacts-key-" + code;

async function deriveRoomId(code: string, password: string) {
  const bytes = (text: string) => new TextEncoder().encode(text);
  const normalized = password.normalize("NFKC").trim().toLowerCase();
  const key = await crypto.subtle.importKey("raw", bytes(normalized), "PBKDF2", false, ["deriveBits"]);
  const settings = { name: "PBKDF2", hash: "SHA-256", salt: bytes("funfacts:" + code), iterations: ITERATIONS };
  const bits = await crypto.subtle.deriveBits(settings, key, 192);
  return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const validCode = (code: string) => /^(lock-)?[a-z0-9]{4,20}$/.test(code);
export class RoomAccess {
  #memoryId: string | null = null;
  join(input: string) {
    const code = input.trim().replace(/^#/, "").toLowerCase();
    if (!validCode(code)) return false;
    location.hash = code;
    return true;
  }
  code = codeFromAddress();
  /** True right after a password was set, when there is a new link to send. */
  justProtected = Boolean(tabStorage.get("funfacts-share"));

  constructor() {
    if (!validCode(this.code)) this.code = "";
    tabStorage.set("funfacts-share", null);
    addEventListener("hashchange", () => {
      if (codeFromAddress() !== this.code) location.reload();
    });
  }

  get isLocked() {
    return this.code.startsWith("lock-");
  }

  /** Whether this tab set the password, so that it can't be wrong. */
  get isOwn() {
    return tabStorage.get("funfacts-own") === this.code;
  }

  /** Leaves this room for a new one by reloading. */
  openNewRoom() {
    location.hash = randomCode();
  }

  get link() {
    return location.href;
  }

  /** The id to connect with, or null if the password is still needed. */
  get roomId(): string | null {
    if (!this.code) return null;
    if (!this.isLocked) return this.code;
    if (this.#memoryId) return this.#memoryId;
    const id = tabStorage.get(keyFor(this.code));
    return typeof id === "string" ? id : null;
  }

  async enterPassword(password: string) {
    this.#memoryId = await deriveRoomId(this.code, password);
    tabStorage.set(keyFor(this.code), this.#memoryId);
  }

  /** Moves to a new, protected room by reloading. */
  async protect(password: string) {
    const code = "lock-" + randomCode();
    tabStorage.set(keyFor(code), await deriveRoomId(code, password));
    if (!tabStorage.get(keyFor(code))) throw new Error("No session storage");
    tabStorage.set("funfacts-own", code);
    tabStorage.set("funfacts-share", true);
    location.hash = code;
  }

  /** Asks for the password again. */
  forgetPassword() {
    tabStorage.set(keyFor(this.code), null);
    location.reload();
  }
}

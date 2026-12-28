import type { PeerOptions } from "peerjs";

declare global {
  /** Overrides the server below; used for testing. */
  var SIGNALLING: PeerOptions | undefined;
}

// Browsers find each other through a signalling server. An empty object means PeerJS's free public one.
// To use your own (npm package "peer"): { host: "peer.example.com", port: 443, secure: true, path: "/" }
export const signalling: PeerOptions = globalThis.SIGNALLING ?? {};

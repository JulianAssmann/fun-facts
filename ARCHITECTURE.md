# Multiplayer

The web host uses one PeerJS hub. Its connection map binds each tab to the player ID in its first presence. The admin role belongs to a player independently of the hub role. This is a cooperative game among trusted peers. There is no identity provider, durable store or consensus service.

## Message flow

1. A page publishes its name, avatar, availability and question-specific answered or passed flags. Secret numbers stay local until placement. Temporary preview positions are coalesced at 50 ms intervals.
2. The page sends an intent with a random command ID, the current hub generation and its last known revision. The relay supplies the sender from the connection. The controller checks membership, permissions, phase and turn before applying a pure move.
3. Accepted actions advance the revision once. The hub validates and publishes the snapshot and acknowledges the command. Stale moves are rejected and may be retried after reviewing the new state. Questions remain in the editor until accepted.
4. During a handover, input is suspended. The new hub collects recovery snapshots for 2.5 seconds and picks the largest revision with a deterministic tie break. It starts a fresh generation and ignores subsequent recovery offers. The last move can still be lost if the hub disappears before any remaining peer receives it.
5. After synchronization there is a 12-second grace period before missing players can be skipped. An admin may confirm a replacement during asking, answering or the reveal. Reopening the original tab keeps its local seat and answer. A different device never inherits a private draft.

The Claude adapter supplies presence only. It retains snapshot comparison through the host's presence API, without web command acknowledgments or hub election.

## Running browser tests

Run `npm ci`, then `npm ci --prefix e2e`, `cd e2e`, `npx playwright install chromium` and `npm test`. Alternatively set CHROMIUM_PATH to an installed Chromium executable. Tests use Vite's PeerJS alias to deliver messages between isolated browser contexts. They exercise the real app and relay code without calling an external signalling service. Verify real network handover separately on two phones.

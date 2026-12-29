class Events {
  cb = {};
  on(k, f) {
    (this.cb[k] ??= []).push(f);
  }
  emit(k, v) {
    for (const f of this.cb[k] ?? []) f(v);
  }
}
let seq = 0;
window.handles = {};
window.incoming = (id, k, data) => {
  const event = window.handles[id];
  if (!event) return;
  if (k === "open") event.open = true;
  if (k === "connection") data = new Link(data);
  event.emit(k, data);
};
class Link extends Events {
  open = false;
  constructor(id) {
    super();
    this.id = id;
    window.handles[id] = this;
  }
  send(data) {
    const msg = JSON.parse(JSON.stringify(data));
    const send = () => window.rpc("send", this.id, msg);
    send();
  }
  close() {
    if (!this.open) return;
    this.open = false;
    window.rpc("close", this.id);
  }
}
export class Peer extends Events {
  constructor(id) {
    super();
    this.id = ++seq;
    window.handles[this.id] = this;
    window.rpc("create", this.id, typeof id === "string" ? id : null);
  }
  connect(id) {
    const link = new Link("link" + ++seq);
    window.rpc("connect", this.id, [id, link.id]);
    return link;
  }
  destroy() {
    window.rpc("destroy", this.id);
  }
}

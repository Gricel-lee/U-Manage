// A very small stand-in for the browser DOM, enough to run src/render.js in Node.
class FakeNode {
  constructor() { this.childNodes = []; this.parentNode = null; }
  append(...nodes) {
    for (const n of nodes) {
      const node = typeof n === 'string' ? new FakeText(n) : n;
      node.parentNode = this;
      this.childNodes.push(node);
    }
  }
  replaceChildren(...nodes) { this.childNodes = []; this.append(...nodes); }
  remove() {
    if (this.parentNode) this.parentNode.childNodes = this.parentNode.childNodes.filter((c) => c !== this);
  }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
}

class FakeText extends FakeNode {
  constructor(text) { super(); this.text = text; }
  get textContent() { return this.text; }
}

class FakeElement extends FakeNode {
  constructor(tag) {
    super();
    this.tagName = tag.toUpperCase();
    this.attributes = {};
    this.listeners = {};
    const props = {};
    this.style = { setProperty: (k, v) => { props[k] = v; }, props };
    this.classList = {
      toggle: (c) => {
        const set = new Set((this.attributes.class || '').split(' ').filter(Boolean));
        if (set.has(c)) set.delete(c); else set.add(c);
        this.attributes.class = [...set].join(' ');
      },
    };
  }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  dispatch(type, event = {}) { for (const fn of this.listeners[type] || []) fn({ target: this, ...event }); }
  get childElementCount() { return this.childNodes.filter((c) => c instanceof FakeElement).length; }
  /** All descendant elements matching a predicate. */
  findAll(pred) {
    const out = [];
    const walk = (n) => {
      for (const c of n.childNodes) {
        if (c instanceof FakeElement) {
          if (pred(c)) out.push(c);
          walk(c);
        }
      }
    };
    walk(this);
    return out;
  }
  byClass(name) {
    return this.findAll((e) => (e.attributes.class || '').split(' ').includes(name));
  }
}

export function installFakeDom() {
  globalThis.Node = FakeNode;
  globalThis.document = {
    createElement: (tag) => new FakeElement(tag),
    createTextNode: (text) => new FakeText(text),
  };
  return { container: () => new FakeElement('div') };
}

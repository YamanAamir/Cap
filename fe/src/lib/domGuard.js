// Browser translation and some extensions replace React's text nodes with their own elements.
// React then calls removeChild/insertBefore on nodes that have moved, the DOM throws, and the
// whole app unmounts to a white page. index.html turns translation off; this covers tools that
// ignore that. Nodes that are where React expects them behave exactly as before.
export function installDomGuard(proto = globalThis.Node?.prototype) {
  if (!proto || proto.__slDomGuard) return;
  Object.defineProperty(proto, '__slDomGuard', { value: true });
  const { removeChild, insertBefore } = proto;

  proto.removeChild = function (child) {
    if (child && child.parentNode !== this) {
      console.warn('DOM changed outside React: removeChild skipped');
      return child;
    }
    return removeChild.call(this, child);
  };

  proto.insertBefore = function (node, reference) {
    if (reference && reference.parentNode !== this) {
      console.warn('DOM changed outside React: node appended instead');
      return insertBefore.call(this, node, null);
    }
    return insertBefore.call(this, node, reference);
  };
}

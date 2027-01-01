// Replaces embedded files (base64 data URLs) in a text with a short label, so logs stay readable.
export const hideBase64 = (text) =>
  String(text ?? '').replace(/data:([\w.+-]+\/[\w.+-]+)?(?:;[\w=.+-]+)*;base64,[A-Za-z0-9+/=_-]*/g, (_, type) =>
    type?.startsWith('image/') ? '[picture]' : '[file]');

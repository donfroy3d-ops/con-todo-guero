export const peerId = code => 'contodoguero31-' + code;
// ?signal=host:puerto permite probar con un servidor PeerJS local
export function peerOptions() {
  const s = new URLSearchParams(location.search).get('signal');
  if (!s) return {};
  const [host, port] = s.split(':');
  return { host, port: +port, path: '/', secure: false };
}
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// Before somebody's code runs, this thread gives away everything with which it could reach a network,
// another page or something that is kept. What is left can only touch the planet.
//
// The rules in public/_headers say the same to the browser. This is the second lock: it also holds where the
// page is opened from a folder, or from a server that does not send those rules.

/** Every way to the network that a browser has. If one of these stays, nothing runs. */
const NETWORK = [
  'fetch', 'fetchLater', 'XMLHttpRequest', 'XMLHttpRequestUpload', 'WebSocket', 'WebSocketStream', 'EventSource', 'WebTransport', 'importScripts', 'RTCPeerConnection', 'RTCDataChannel', 'navigator', 'location', 'BackgroundFetchManager', 'PushManager', 'Notification', 'ServiceWorkerRegistration',
];
export const EXITS = [
  ...NETWORK,
  // To other pages and threads
  'Worker', 'SharedWorker', 'BroadcastChannel', 'open', 'opener', 'postMessage', 'close', 'onmessage', 'onmessageerror', 'onrtctransform',
  // To what is kept
  'indexedDB', 'caches', 'cookieStore', 'localStorage', 'sessionStorage', 'StorageManager', 'webkitRequestFileSystem', 'webkitRequestFileSystemSync', 'webkitResolveLocalFileSystemURL', 'webkitResolveLocalFileSystemSyncURL', 'FileSystemHandle', 'FileSystemFileHandle', 'FileSystemDirectoryHandle',
];

const no = () => {
  throw new EvalError('Code generation from strings disallowed for this context');
};

/** Take a name away from an object and from everything that it inherits from. */
function without(scope, name) {
  for (let o = scope; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) if (Object.hasOwn(o, name)) delete o[name];
  // Also when somebody asks for it later, and when it could not be deleted.
  try {
    Object.defineProperty(scope, name, { value: undefined, writable: false, configurable: false });
  } catch {
    // It was locked before. Checked below.
  }
  let left;
  try {
    left = scope[name];
  } catch {
    // Not even to be looked at: gone.
  }
  if (left !== undefined && NETWORK.includes(name)) throw new Error(`This browser does not let go of ${name}, so nothing runs here.`);
}

/** Lock the door. There is no way back: a new thread begins with everything again. */
export function alone(scope = globalThis) {
  const { setTimeout: later, setInterval: often } = scope;
  for (const name of EXITS) without(scope, name);
  // Text that becomes code would not go through the simulation, and could ask for import().
  for (const f of [function () {}, async function () {}, function* () {}, async function* () {}]) {
    Object.defineProperty(Object.getPrototypeOf(f), 'constructor', { value: no, writable: false, configurable: false });
  }
  const fixed = (name, value) => Object.defineProperty(scope, name, { value, writable: false, configurable: false });
  fixed('eval', no);
  fixed('Function', no);
  fixed('setTimeout', (f, ...rest) => (typeof f === 'function' ? later(f, ...rest) : no()));
  fixed('setInterval', (f, ...rest) => (typeof f === 'function' ? often(f, ...rest) : no()));
}

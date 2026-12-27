/* Talks to the VMTM server.
   Web app (the normal case): the screens are served by the VMTM server itself, so every request
   goes to the same address the page was opened from (works on PCs, iPads and Android tablets).
   Desktop app (Electron) and the development server: the address is set in Settings. */

const DEFAULT_SERVER = "http://localhost:8000";
let token = sessionStorage.getItem("vmtm.token") || null;

/* true when the page was opened from the VMTM server in a browser */
export const IS_WEB = !window.vmtm && /^https?:$/.test(window.location.protocol) && !import.meta.env.DEV;

export function getServer() {
  if (IS_WEB) return window.location.origin;
  if (window.vmtm?.getServer) return window.vmtm.getServer() || DEFAULT_SERVER;
  try { return localStorage.getItem("vmtm.server") || DEFAULT_SERVER; } catch { return DEFAULT_SERVER; }
}

export function setServer(url) {
  const clean = url.trim().replace(/\/+$/, "");
  if (window.vmtm?.setServer) window.vmtm.setServer(clean);
  else try { localStorage.setItem("vmtm.server", clean); } catch { /* ignore */ }
}

export function setToken(t) {
  token = t;
  if (t) sessionStorage.setItem("vmtm.token", t);
  else sessionStorage.removeItem("vmtm.token");
}

export const hasToken = () => !!token;

export class ApiError extends Error {
  constructor(status, message, missing) {
    super(message);
    this.status = status;
    this.missing = missing || [];
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(method, path, body, { raw } = {}) {
  let res;
  try {
    res = await fetch(getServer() + path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, IS_WEB
      ? "Cannot reach the VMTM server. Outside the office, switch on the VPN (OpenVPN Connect) and use the VPN address; in the office, use the office address. Then try again."
      : `Cannot reach the VMTM server at ${getServer()}. Check the network, or the server address in Settings.`);
  }
  if (res.status === 401 && token) {
    setToken(null);
    onUnauthorized();
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status}).`, missing;
    try {
      const j = await res.json();
      const d = j.detail;
      if (typeof d === "string") msg = d;
      else if (d && typeof d === "object" && d.message) { msg = d.message; missing = d.missing; }
      else if (Array.isArray(d)) msg = d.map((x) => x.msg).join("; ");
    } catch { /* not JSON */ }
    throw new ApiError(res.status, msg, missing);
  }
  return raw ? res : res.json();
}

export const api = {
  health: () => request("GET", "/health"),
  setup: () => request("GET", "/auth/setup"),
  signup: (b) => request("POST", "/auth/signup", b),
  login: (b) => request("POST", "/auth/login", b),
  me: () => request("GET", "/auth/me"),
  forgot: (email) => request("POST", "/auth/forgot", { email }),
  reset: (b) => request("POST", "/auth/reset", b),
  staff: () => request("GET", "/admin/users"),
  addStaff: (b) => request("POST", "/admin/users", b),
  updateStaff: (id, b) => request("PATCH", `/admin/users/${id}`, b),
  inviteStaff: (id) => request("POST", `/admin/users/${id}/invite`),
  unlockStaff: (id) => request("POST", `/admin/users/${id}/unlock`),
  catalog: () => request("GET", "/catalog"),
  removeSection: (kind, id) => request("DELETE", `/catalog/${kind}/${id}`),
  clients: (q = "", testType = "") =>
    request("GET", `/clients?q=${encodeURIComponent(q)}&test_type=${encodeURIComponent(testType)}`),
  createClient: (name) => request("POST", "/clients", { name }),
  clientTests: (id, testType) => request("GET", `/clients/${id}/tests?test_type=${encodeURIComponent(testType)}`),
  createTest: (clientId, testType, title = "") =>
    request("POST", "/tests", { client_id: clientId, test_type: testType, title }),
  test: (id) => request("GET", `/tests/${id}`),
  calc: (testType, inputs) => request("POST", `/calc/${testType}`, { inputs }),
  saveRun: (testId, inputs) => request("POST", `/tests/${testId}/runs`, { inputs }),
  run: (id) => request("GET", `/runs/${id}`),
  createReport: (runId, kind) => request("POST", `/runs/${runId}/reports`, { kind }),
  async reportBlob(reportId) {
    const res = await request("GET", `/reports/${reportId}/pdf`, undefined, { raw: true });
    return res.blob();
  },
};

/* Save a file through the browser download (Electron shows the Save dialog). */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

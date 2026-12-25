/**
 * A tiny OBS WebSocket (v5, built into OBS 28+) client: connect, log in, send requests.
 * OBS: Tools → WebSocket Server Settings → Enable, then copy the port and password.
 * https pages may open ws://localhost, so the Pages-hosted dock can reach OBS on the same Mac.
 */

const b64sha256 = async (s: string) =>
  btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))));

/** The login string OBS asks for: base64(sha256(base64(sha256(password + salt)) + challenge)). */
export const authString = async (password: string, salt: string, challenge: string) =>
  b64sha256((await b64sha256(password + salt)) + challenge);

type Pending = { resolve: (d: unknown) => void; reject: (e: Error) => void };

export class ObsSocket {
  private pending = new Map<string, Pending>();
  private seq = 0;
  onClose: (() => void) | null = null;

  private constructor(private ws: WebSocket) {
    ws.addEventListener("message", (e) => {
      const m = JSON.parse(String(e.data));
      if (m.op !== 7) return;
      const p = this.pending.get(m.d.requestId);
      if (!p) return;
      this.pending.delete(m.d.requestId);
      if (m.d.requestStatus?.result) p.resolve(m.d.responseData ?? {});
      else p.reject(new Error(m.d.requestStatus?.comment || `OBS error ${m.d.requestStatus?.code}`));
    });
    ws.addEventListener("close", () => {
      for (const p of this.pending.values()) p.reject(new Error("หลุดการเชื่อมต่อ OBS"));
      this.pending.clear();
      this.onClose?.();
    });
  }

  /** Open the socket and log in; rejects with a Thai message the dock can show. */
  static connect(url: string, password: string, timeoutMs = 5000): Promise<ObsSocket> {
    return new Promise((resolve, reject) => {
      let ws: WebSocket;
      try { ws = new WebSocket(url); } catch { reject(new Error("ที่อยู่ WebSocket ไม่ถูกต้อง")); return; }
      const fail = (msg: string) => { clearTimeout(timer); ws.close(); reject(new Error(msg)); };
      const timer = setTimeout(() => fail("ต่อ OBS ไม่ได้ (หมดเวลา) เช็กว่าเปิด WebSocket Server ใน OBS แล้ว"), timeoutMs);
      ws.addEventListener("error", () => fail("ต่อ OBS ไม่ได้ เช็กว่าเปิด WebSocket Server ใน OBS และพอร์ตถูกต้อง"));
      ws.addEventListener("close", (e) => { if (e.code === 4009) fail("รหัสผ่าน OBS WebSocket ไม่ถูกต้อง"); });
      ws.addEventListener("message", async (e) => {
        const m = JSON.parse(String(e.data));
        if (m.op === 0) {
          const a = m.d.authentication;
          if (a && !password) { fail("OBS ตั้งรหัสผ่าน WebSocket ไว้ ใส่รหัสก่อน"); return; }
          ws.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, eventSubscriptions: 0, ...(a ? { authentication: await authString(password, a.salt, a.challenge) } : {}) } }));
        } else if (m.op === 2) {
          clearTimeout(timer);
          resolve(new ObsSocket(ws));
        }
      }, { once: false });
    });
  }

  call<T = Record<string, unknown>>(requestType: string, requestData?: object): Promise<T> {
    const requestId = String(++this.seq);
    return new Promise((resolve, reject) => {
      this.pending.set(requestId, { resolve: resolve as (d: unknown) => void, reject });
      this.ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
    });
  }

  close() { this.ws.close(); }
}

// A software passkey: enough of WebAuthn for Auth to check a real signature (ES256, no attestation).
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";

const ORIGIN = "http://localhost:5173";
const RP_ID = "localhost";

const b64 = (data: Buffer) => data.toString("base64url");
const sha256 = (data: Buffer | string) => createHash("sha256").update(data).digest();

/** The CBOR this needs: small integers, byte and text strings, and maps. */
function cbor(value: unknown): Buffer {
  const head = (major: number, n: number) =>
    n < 24 ? Buffer.from([(major << 5) | n])
    : n < 256 ? Buffer.from([(major << 5) | 24, n])
    : Buffer.from([(major << 5) | 25, n >> 8, n & 255]);
  if (typeof value === "number") return value >= 0 ? head(0, value) : head(1, -1 - value);
  if (typeof value === "string") return Buffer.concat([head(3, Buffer.byteLength(value)), Buffer.from(value)]);
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value]);
  const entries = value instanceof Map ? [...value] : Object.entries(value as object);
  return Buffer.concat([head(5, entries.length), ...entries.flatMap(([k, v]) => [cbor(k), cbor(v)])]);
}

export function passkey() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const id = randomBytes(32);
  let count = 0;

  const client = (type: string, challenge: string) =>
    Buffer.from(JSON.stringify({ type, challenge, origin: ORIGIN, crossOrigin: false }));
  const authData = (flags: number, extra = Buffer.alloc(0)) => {
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(++count);
    return Buffer.concat([sha256(RP_ID), Buffer.from([flags]), counter, extra]);
  };
  const credential = (response: object) => ({
    id: b64(id), rawId: b64(id), type: "public-key", clientExtensionResults: {}, response,
  });

  return {
    /** Answers the options of a registration. */
    create(options: { challenge: string }) {
      const jwk = publicKey.export({ format: "jwk" });
      const cose = cbor(new Map<number, unknown>([
        [1, 2], [3, -7], [-1, 1],
        [-2, Buffer.from(jwk.x!, "base64url")], [-3, Buffer.from(jwk.y!, "base64url")],
      ]));
      const attested = Buffer.concat([Buffer.alloc(16), Buffer.from([0, id.length]), id, cose]);
      return credential({
        clientDataJSON: b64(client("webauthn.create", options.challenge)),
        attestationObject: b64(cbor({ fmt: "none", attStmt: {}, authData: authData(0x45, attested) })),
      });
    },
    /** Answers the options of a sign-in. */
    get(options: { challenge: string }) {
      const data = client("webauthn.get", options.challenge);
      const auth = authData(0x05);
      return credential({
        clientDataJSON: b64(data),
        authenticatorData: b64(auth),
        signature: b64(sign("sha256", Buffer.concat([auth, sha256(data)]), privateKey)),
      });
    },
  };
}

import Dexie from "dexie";
import { backup, type Duel } from "./profile";
type Vault = {
  name: string;
  salt: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
  revision: number;
};
const db = new Dexie("nib-local");
db.version(1).stores({ vaults: "name" });
const vaults = db.table<Vault, string>("vaults");
export type Account = {
  displayName?: string;
  name: string;
  key: CryptoKey;
  salt: Vault["salt"];
  duels: Duel[];
  revision: number;
};
export async function unlock(
  name: string,
  password: string,
  create: boolean | "firebase",
): Promise<Account> {
  const saved = await vaults.get(name);
  if (create === true && saved)
    throw Error("That profile already exists. Sign in instead.");
  if (!create && !saved) throw Error("No matching profile on this browser.");
  const salt = saved?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", iterations: 600000, hash: "SHA-256", salt },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  const account = {
    name,
    key,
    salt,
    revision: saved?.revision ?? 0,
    duels: [],
  };
  if (!saved) return persist(account, []);
  try {
    const bytes = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: saved.iv },
      key,
      saved.data,
    );
    return {
      ...account,
      duels: backup.parse(JSON.parse(new TextDecoder().decode(bytes))).duels,
    };
  } catch {
    throw Error("Couldn’t unlock this notebook. Check your password.");
  }
}
export async function persist(
  account: Account,
  changes: Duel[],
  replace = false,
) {
  const merged = new Map(account.duels.map((d) => [d.id, d]));
  for (const d of changes)
    if (replace || !merged.has(d.id)) merged.set(d.id, d);
  const payload = backup.parse({
    version: 1,
    duels: Array.from(merged.values()),
  });
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    account.key,
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const revision = account.revision + 1;
  await db.transaction("rw", vaults, async () => {
    const current = await vaults.get(account.name);
    if ((current?.revision ?? 0) !== account.revision)
      throw Error(
        "Notebook changed in another tab. Sign in again before saving.",
      );
    await vaults.put({
      name: account.name,
      salt: account.salt,
      revision,
      iv,
      data,
    });
  });
  return { ...account, duels: payload.duels, revision };
}

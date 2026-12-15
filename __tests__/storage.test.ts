import { createSecureStore, createStorage } from "../lib";
import { failures, readSecret, secrets } from "./mocks/keychain.mock";
import { files } from "./mocks/mmkv.mock";

type Prefs = {
  theme: "light" | "dark";
  count: number;
  tags: string[];
  flag: boolean;
};

describe("createStorage", () => {
  it("stores typed JSON values under the namespace", () => {
    const prefs = createStorage<Prefs>({ namespace: "prefs" });
    prefs.set("theme", "dark");
    prefs.set("count", 0);
    prefs.set("tags", ["a", "b"]);
    prefs.set("flag", false);
    expect(prefs.get("theme")).toBe("dark");
    expect(prefs.get("count")).toBe(0);
    expect(prefs.get("tags")).toEqual(["a", "b"]);
    expect(prefs.get("flag")).toBe(false);
    expect(prefs.has("theme")).toBe(true);
    expect(prefs.keys().sort()).toEqual(["count", "flag", "tags", "theme"]);
    expect(files.get("app")?.get("prefs/theme")).toBe('"dark"');
    expect(prefs.namespace).toBe("prefs");
  });

  it("returns undefined for a missing or unreadable value", () => {
    const prefs = createStorage<Prefs>({ namespace: "prefs" });
    expect(prefs.get("theme")).toBeUndefined();
    files.get("app")?.set("prefs/theme", "{not json");
    expect(prefs.get("theme")).toBeUndefined();
  });

  it("removes one key and clears only its own namespace", () => {
    const user = createStorage<Prefs>({ namespace: "user:1" });
    const other = createStorage<Prefs>({ namespace: "user:10" });
    user.set("theme", "dark");
    user.set("count", 2);
    other.set("theme", "light");
    user.remove("count");
    expect(user.has("count")).toBe(false);
    user.clear();
    expect(user.keys()).toEqual([]);
    expect(other.get("theme")).toBe("light");
    expect(files.get("app")?.has("user:1/__version")).toBe(false);
  });

  it("keeps instances apart by id", () => {
    createStorage<Prefs>({ id: "cache", namespace: "prefs" }).set("count", 1);
    expect(
      createStorage<Prefs>({ namespace: "prefs" }).get("count")
    ).toBeUndefined();
  });

  it("refuses a wrong namespace or version", () => {
    expect(() => createStorage({ namespace: "" })).toThrow(TypeError);
    expect(() => createStorage({ namespace: "a/b" })).toThrow('without "/"');
    expect(() => createStorage({ namespace: 3 as never })).toThrow(
      "received number"
    );
    expect(() => createStorage({ namespace: "x", version: 0 })).toThrow(
      RangeError
    );
    expect(() => createStorage({ namespace: "x", version: 1.5 })).toThrow(
      RangeError
    );
    expect(() =>
      createStorage({ namespace: "x", version: Number.NaN })
    ).toThrow(RangeError);
  });

  describe("migrations", () => {
    it("marks a fresh namespace without migrating", () => {
      const migrate = jest.fn();
      createStorage({ namespace: "prefs", version: 3, migrate });
      expect(migrate).not.toHaveBeenCalled();
      expect(files.get("app")?.get("prefs/__version")).toBe("3");
    });

    it("migrates unmarked data from 0", () => {
      files.set("app", new Map([["prefs/old", '"x"']]));
      const migrate = jest.fn((_from: number, raw) => {
        expect(raw.keys()).toEqual(["old"]);
        raw.set("theme", raw.get("old"));
        raw.remove("old");
      });
      const prefs = createStorage<{ theme: string }>({
        namespace: "prefs",
        version: 2,
        migrate,
      });
      expect(migrate).toHaveBeenCalledWith(0, expect.anything());
      expect(prefs.get("theme")).toBe("x");
      expect(prefs.keys()).toEqual(["theme"]);
    });

    it("marks unmarked data without a migration", () => {
      files.set("app", new Map([["prefs/old", '"x"']]));
      createStorage({ namespace: "prefs", version: 2 });
      expect(files.get("app")?.get("prefs/__version")).toBe("2");
    });

    it("runs once from the stored version and moves the mark after it returns", () => {
      createStorage({ namespace: "prefs", version: 1 });
      const migrate = jest.fn();
      createStorage({ namespace: "prefs", version: 2, migrate });
      createStorage({ namespace: "prefs", version: 2, migrate });
      expect(migrate).toHaveBeenCalledTimes(1);
      expect(migrate).toHaveBeenCalledWith(1, expect.anything());
    });

    it("upgrades the mark without a migration function", () => {
      createStorage({ namespace: "prefs", version: 1 });
      createStorage({ namespace: "prefs", version: 4 });
      expect(files.get("app")?.get("prefs/__version")).toBe("4");
    });

    it("leaves the mark when the migration throws, so it runs again", () => {
      createStorage({ namespace: "prefs", version: 1 });
      const failing = (): void => {
        throw new Error("boom");
      };
      expect(() =>
        createStorage({ namespace: "prefs", version: 2, migrate: failing })
      ).toThrow("boom");
      expect(files.get("app")?.get("prefs/__version")).toBe("1");
    });

    it("leaves a newer version as it is", () => {
      createStorage({ namespace: "prefs", version: 5 });
      const migrate = jest.fn();
      createStorage({ namespace: "prefs", version: 2, migrate });
      expect(migrate).not.toHaveBeenCalled();
      expect(files.get("app")?.get("prefs/__version")).toBe("5");
    });
  });
});

describe("createSecureStore", () => {
  it("keeps one service per key", async () => {
    const store = createSecureStore({ service: "demo" });
    expect(await store.set("pin", "1234")).toBe(true);
    expect(secrets.get("demo:pin")).toBe("1234");
    expect(await store.get("pin")).toBe("1234");
    expect(await store.remove("pin")).toBe(true);
    expect(await store.get("pin")).toBeUndefined();
  });

  it("uses the default service", async () => {
    await createSecureStore().set("k", "v");
    expect(secrets.get("app-native:k")).toBe("v");
  });

  it("reports an unavailable platform without falling back", async () => {
    const store = createSecureStore();
    failures.refuse = true;
    expect(await store.set("k", "v")).toBe(false);
    failures.refuse = false;
    failures.write = true;
    expect(await store.set("k", "v")).toBe(false);
    failures.read = true;
    expect(await store.get("k")).toBeUndefined();
    failures.remove = true;
    expect(await store.remove("k")).toBe(false);
    expect(secrets.size).toBe(0);
  });

  it("refuses wrong keys and values", async () => {
    const store = createSecureStore();
    await expect(store.get("")).rejects.toThrow(TypeError);
    await expect(store.set("k", 1 as never)).rejects.toThrow(
      "value must be a string"
    );
    await expect(store.remove(undefined as never)).rejects.toThrow(
      "received undefined"
    );
    expect(readSecret).not.toHaveBeenCalled();
  });
});

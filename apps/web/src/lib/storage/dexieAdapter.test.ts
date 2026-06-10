// fake-indexeddb/auto installs an in-memory IndexedDB into globalThis so
// Dexie runs under Node — must be imported before the adapter.
import "fake-indexeddb/auto";
import { storageAdapterConformanceTests } from "@lociiq/core/testing";
import { DexieStorageAdapter } from "./dexieAdapter";

storageAdapterConformanceTests(
  "DexieStorageAdapter",
  // Unique db name per test for isolation (beforeEach calls this fresh)
  () => new DexieStorageAdapter(`test-${crypto.randomUUID()}`)
);

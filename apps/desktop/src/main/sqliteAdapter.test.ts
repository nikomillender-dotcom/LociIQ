import { storageAdapterConformanceTests } from "@lociiq/core/testing";
import { SQLiteStorageAdapter } from "./sqliteAdapter";

// :memory: gives each test a fresh isolated database (beforeEach calls this).
// This also conformance-tests the shared SqlStorageAdapter in @lociiq/core,
// which the mobile expo-sqlite adapter reuses with a different driver.
storageAdapterConformanceTests("SQLiteStorageAdapter", () =>
  new SQLiteStorageAdapter(":memory:").init()
);

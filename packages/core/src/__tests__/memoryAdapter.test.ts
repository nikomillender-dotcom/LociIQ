import { MemoryStorageAdapter } from "../memoryAdapter";
import { storageAdapterConformanceTests } from "../testing";

storageAdapterConformanceTests("MemoryStorageAdapter", () => new MemoryStorageAdapter());

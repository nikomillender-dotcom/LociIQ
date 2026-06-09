import { contextBridge, ipcRenderer } from "electron";
import type { IPCChannel } from "../main/ipc-channels";

// Expose a typed IPC bridge to the renderer (no direct Node access in renderer).
contextBridge.exposeInMainWorld("lociiq", {
  invoke: (channel: IPCChannel, ...args: unknown[]) =>
    ipcRenderer.invoke(channel, ...args),
});

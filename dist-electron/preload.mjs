"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("electronAPI", {
  processBot: (acc) => electron.ipcRenderer.send("set-bot", acc)
});

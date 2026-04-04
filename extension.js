const fs = require("fs");
const path = require("path");
const vscode = require("vscode");
const Database = require("better-sqlite3");

const ACKNOWLEDGMENTS = ["Noted.", "Got it.", "I hear you."];
const DB_FILENAME = "listener.sqlite";

function activate(context) {
  let database;

  try {
    const storagePath = context.globalStorageUri.fsPath;
    fs.mkdirSync(storagePath, { recursive: true });

    database = initializeDatabase(path.join(storagePath, DB_FILENAME));
    purgeExpiredEntries(database);
  } catch (_error) {
    vscode.window.showErrorMessage("Listener could not start.");
    return;
  }

  const captureCommand = vscode.commands.registerCommand("listener.capture", async () => {
    const message = await vscode.window.showInputBox({
      prompt: "Speak",
      placeHolder: "Type anything",
      ignoreFocusOut: true,
      validateInput(value) {
        return value.trim() ? null : "Enter a message.";
      }
    });

    if (typeof message !== "string") {
      return;
    }

    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      return;
    }

    try {
      database.prepare("INSERT INTO entries (message) VALUES (?)").run(trimmedMessage);
      vscode.window.showInformationMessage(randomAcknowledgment());
    } catch (_error) {
      vscode.window.showErrorMessage("Listener could not save that.");
    }
  });

  context.subscriptions.push(captureCommand);
  context.subscriptions.push({
    dispose() {
      if (database) {
        database.close();
      }
    }
  });
}

function deactivate() {}

function initializeDatabase(databasePath) {
  const database = new Database(databasePath);

  database.exec(`
    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  return database;
}

function purgeExpiredEntries(database) {
  // Retention is enforced locally on startup to keep the extension write-only.
  database
    .prepare("DELETE FROM entries WHERE created_at < datetime('now', '-7 days')")
    .run();
}

function randomAcknowledgment() {
  const index = Math.floor(Math.random() * ACKNOWLEDGMENTS.length);
  return ACKNOWLEDGMENTS[index];
}

module.exports = {
  activate,
  deactivate
};

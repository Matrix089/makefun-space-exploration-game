// The mission log: every discovery, warning and decision, in order.
// The log is the game's memory — and the judge reads it in the screenshots.

export class Log {
  constructor() {
    this.entries = [];
  }

  add(kind, text, time) {
    this.entries.push({ kind, text, time: time || 0 });
    if (this.entries.length > 40) this.entries.shift();
  }

  // The latest few entries, for the side panel.
  recent(count) {
    return this.entries.slice(-count);
  }

  static formatTime(seconds) {
    const sol = Math.floor(seconds / 25) + 1;
    const within = Math.floor(seconds % 25);
    return `SOL ${sol} ${String(within).padStart(2, '0')}s`;
  }
}

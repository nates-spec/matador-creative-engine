// Undo/redo history — standalone version for cleanup tool
// Stores serialized snapshots of any state (mask data, canvas state, etc.)

export class History {
  constructor(maxSize = 50) {
    this.stack = [];
    this.pointer = -1;
    this.maxSize = maxSize;
  }

  /** Push a raw state snapshot (Uint8Array, object, etc.). */
  push(state) {
    // Trim any future states (redo stack)
    this.stack = this.stack.slice(0, this.pointer + 1);

    // Store the state (caller is responsible for cloning if needed)
    this.stack.push(state);
    this.pointer = this.stack.length - 1;

    // Trim old states if over max size
    if (this.stack.length > this.maxSize) {
      this.stack.shift();
      this.pointer--;
    }
  }

  /** Undo: move pointer back and return the previous state. */
  undo() {
    if (this.pointer <= 0) return null;
    this.pointer--;
    return this.stack[this.pointer];
  }

  /** Redo: move pointer forward and return the next state. */
  redo() {
    if (this.pointer >= this.stack.length - 1) return null;
    this.pointer++;
    return this.stack[this.pointer];
  }

  canUndo() {
    return this.pointer > 0;
  }

  canRedo() {
    return this.pointer < this.stack.length - 1;
  }

  clear() {
    this.stack = [];
    this.pointer = -1;
  }
}

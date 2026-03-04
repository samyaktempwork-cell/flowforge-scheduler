/**
 * Minimal binary min-heap priority queue used for scheduling decisions.
 */
export class PriorityQueue<T> {
  private heap: Array<{ priority: number; value: T }> = [];

  enqueue(value: T, priority: number): void {
    this.heap.push({ value, priority });
    this.bubbleUp(this.heap.length - 1);
  }

  dequeue(): T | undefined {
    if (this.heap.length === 0) return undefined;
    const root = this.heap[0];
    const end = this.heap.pop();
    if (end && this.heap.length > 0) {
      this.heap[0] = end;
      this.sinkDown(0);
    }
    return root?.value;
  }

  clear(): void {
    this.heap = [];
  }

  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  size(): number {
    return this.heap.length;
  }

  private bubbleUp(index: number): void {
    const element = this.heap[index]!;
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const parent = this.heap[parentIndex]!;
      if (element.priority >= parent.priority) break;
      this.heap[parentIndex] = element;
      this.heap[index] = parent;
      index = parentIndex;
    }
  }

  private sinkDown(index: number): void {
    const length = this.heap.length;
    const element = this.heap[index]!;

    while (true) {
      const leftIdx = 2 * index + 1;
      const rightIdx = 2 * index + 2;
      let swap: number | null = null;

      if (leftIdx < length) {
        const left = this.heap[leftIdx]!;
        if (left.priority < element.priority) {
          swap = leftIdx;
        }
      }
      if (rightIdx < length) {
        const right = this.heap[rightIdx]!;
        if (
          (swap === null && right.priority < element.priority) ||
          (swap !== null && right.priority < this.heap[swap]!.priority)
        ) {
          swap = rightIdx;
        }
      }
      if (swap === null) break;
      this.heap[index] = this.heap[swap]!;
      this.heap[swap] = element;
      index = swap;
    }
  }
}

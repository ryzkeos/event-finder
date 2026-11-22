export class MinHeap<T> {
  private items: T[] = [];
  private priorities: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: T, priority: number): void {
    let index = this.items.length;
    this.items.push(item);
    this.priorities.push(priority);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.priorities[parent] <= priority) break;
      this.swap(index, parent);
      index = parent;
    }
  }

  pop(): { item: T; priority: number } | undefined {
    const length = this.items.length;
    if (length === 0) return undefined;

    const top = { item: this.items[0], priority: this.priorities[0] };
    const last_item = this.items.pop() as T;
    const last_priority = this.priorities.pop() as number;

    if (length > 1) {
      this.items[0] = last_item;
      this.priorities[0] = last_priority;
      this.sift_down(0);
    }
    return top;
  }

  private sift_down(start: number): void {
    const length = this.items.length;
    let index = start;
    for (;;) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (left < length && this.priorities[left] < this.priorities[smallest]) smallest = left;
      if (right < length && this.priorities[right] < this.priorities[smallest]) smallest = right;
      if (smallest === index) return;
      this.swap(index, smallest);
      index = smallest;
    }
  }

  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    [this.priorities[a], this.priorities[b]] = [this.priorities[b], this.priorities[a]];
  }
}

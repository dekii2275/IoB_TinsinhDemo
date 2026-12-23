export class UnionFind {
  constructor(n) { this.p = new Int32Array(n).map((_, i) => i); }
  find(x) { while (this.p[x] !== x) { this.p[x] = this.p[this.p[x]]; x = this.p[x]; } return x; }
  join(a, b) { a = this.find(a); b = this.find(b); if (a !== b) this.p[a] = b; }
  count() { let c = 0; for (let i = 0; i < this.p.length; i++) if (this.find(i) === i) c++; return c; }
}

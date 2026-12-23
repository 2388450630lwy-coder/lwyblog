import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const html = readFileSync(new URL("../public/unity-quiz.html", import.meta.url), "utf8");
const source = html.match(/<script id="quiz-engine">([\s\S]*?)<\/script>/)[1];
const { bank, modules, draw, grade } = runInNewContext(source + "\n({bank, modules, draw, grade})");

assert.equal(modules.length, 12);
assert.equal(bank.length, 1143);
assert.equal(new Set(bank.map(q => q.id)).size, bank.length);
assert.equal(new Set(bank.map(q => q.title)).size, bank.length);
assert.deepEqual([0, 1, 2, 3, 4, 5].map(type => bank.filter(q => q.type === type).length),
  [378, 126, 252, 9, 126, 252]);

for (const q of bank) {
  const { title, options, answer, type } = q;
  assert.ok(q.note && !q.note.includes("undefined"), title);
  assert.equal(new Set(options).size, options.length, title);
  if (type >= 4) {
    assert.ok(grade(q, answer[0]), title);
    assert.ok(!grade(q, ""), title);
  } else {
    assert.ok(answer.every(a => options.includes(a)), title);
    assert.ok(grade(q, answer), title);
    assert.ok(!grade(q, answer.slice(1)), title);
    if (type === 1 || type === 3) assert.equal(grade(q, [...answer].reverse()), type === 1, title);
    if (type === 1) assert.ok(!grade(q, options), title);
  }
}

const sample = draw(bank, 100, true);
assert.equal(new Set(sample.map(q => q.topic)).size, 100);
assert.equal(new Set(draw(bank, bank.length, true)).size, bank.length);
assert.ok(grade(bank.find(q => q.topic === "点积" && q.type === 4), " vector3.DOT "));
console.log("Unity 题库检查通过，共 " + bank.length + " 道题。");

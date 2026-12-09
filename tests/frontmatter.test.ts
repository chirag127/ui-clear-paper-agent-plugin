import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFrontmatter } from './lib/frontmatter.ts';

test('parses flat keys and the body', () => {
  const p = parseFrontmatter('---\nname: a\ndescription: b: c\n---\n\n# Body\n');
  assert.ok(p);
  assert.equal(p.data.name, 'a');
  assert.equal(p.data.description, 'b: c');
  assert.equal(p.body, '# Body\n');
});

test('strips matching quotes and handles CRLF', () => {
  const p = parseFrontmatter('---\r\nokf_version: "0.3"\r\ninput_match: \'"x"\'\r\n---\r\nbody');
  assert.ok(p);
  assert.equal(p.data.okf_version, '0.3');
  assert.equal(p.data.input_match, '"x"');
});

test('returns null without frontmatter', () => {
  assert.equal(parseFrontmatter('# Title\n'), null);
  assert.equal(parseFrontmatter('---\nname: a\n'), null);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';

const require = createRequire(import.meta.url);
const svgDir = join(require.resolve('react-native-svg/package.json'), '..', 'lib', 'commonjs');

// Exercise the installed vendor's real CSS/XML algorithms and real CSS dependencies;
// only replace the host-native tag registry with inert React element tag names.
// This is not an Android/iOS renderer test.
function loadVendor(file, substitutions) {
  const vendorRequire = createRequire(file);
  const module = { exports: {} };
  const factory = runInThisContext('(function(require,module,exports) {\n' + readFileSync(file, 'utf8') + '\n})', { filename: file });
  factory((name) => Object.hasOwn(substitutions, name) ? substitutions[name] : vendorRequire(name), module, module.exports);
  return module.exports;
}
test('react-native-svg installed parser and stylesheet middleware handle ordinary selector fixtures', () => {
  const tags = Object.fromEntries(['svg','g','rect','style','circle','path'].map(x => [x, x]));
  const xml = loadVendor(join(svgDir, 'xml.js'), { './xmlTags': { tags }, './utils/fetchData': { fetchText: () => { throw new Error('network disabled in fixture'); } } });
  const { inlineStyles } = loadVendor(join(svgDir, 'css/css.js'), { 'react-native-svg': xml });
  const result = xml.parse('<svg><style>.accent { fill: #1155aa } g > rect { stroke: #222222 } #selected { stroke-width: 2 } .other { fill: #ffffff }</style><g><rect id="selected" class="accent" width="12" height="12"/><circle class="other" r="4"/></g></svg>', inlineStyles);
  const g = result.children.find(x => x.type === 'g');
  const rect = g.props.children.find(x => x.type === 'rect');
  const circle = g.props.children.find(x => x.type === 'circle');
  assert.equal(rect.props.style.fill, '#1155aa');
  assert.equal(rect.props.style.stroke, '#222222');
  assert.equal(rect.props.style.strokeWidth, '2');
  assert.equal(circle.props.style.fill, '#ffffff');
  assert.equal(circle.props.style.stroke, undefined);
});
test('installed Expo fingerprint path matching preserves include/exclude and dotfile behavior', () => {
  const f = require('@expo/fingerprint/build/utils/Path');
  const rules = ['node_modules/**', '**/*.log', '!node_modules/keep.js'];
  assert.equal(f.isIgnoredPath('node_modules/pkg/index.js', rules), true);
  assert.equal(f.isIgnoredPath('node_modules/keep.js', rules), false);
  assert.equal(f.isIgnoredPath('src/.debug.log', rules), true);
  assert.equal(f.isIgnoredPath('src/index.ts', rules), false);
  assert.equal(f.buildDirMatchObjects(f.buildPathMatchObjects(['node_modules/**'])).length, 1);
});

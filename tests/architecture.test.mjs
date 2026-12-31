import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import ts from 'typescript';
const root = resolve('src');
function walk(dir) { return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(resolve(dir,e.name)) : [resolve(dir,e.name)]); }
function feature(path) { return path.split(sep)[0] === 'features' ? path.split(sep)[1] : undefined; }
function specifiers(file) {
 const source = ts.createSourceFile(file, readFileSync(file,'utf8'), ts.ScriptTarget.Latest, true);
 const out = [];
 const visit = node => {
   if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) out.push(node.moduleSpecifier.text);
   if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require')) && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) out.push(node.arguments[0].text);
   ts.forEachChild(node,visit);
 };
 visit(source);
 return out;
}
test('client layering: routes and features depend on shared; cross-feature imports only through public shell/auth; server stays isolated', () => {
  const files = walk(root).filter(f => /\.tsx?$/.test(f));
  for (const file of files) for (const spec of specifiers(file)) {
    if (!spec.startsWith('.')) { assert(!/^(pg|node:|server\/|api\/)/.test(spec),file+' imports server module'); continue; }
    const target = resolve(dirname(file), spec);
    const found = [target,target+'.ts',target+'.tsx',resolve(target,'index.ts')].find(p => existsSync(p) && !readdirSafe(p));
    assert(found, file+' unresolved '+spec);
    const dest = relative(root,found), src = relative(root,file);
    if (dest.startsWith('..'+sep)) { assert(dest.startsWith('..'+sep+'assets'+sep),src+' imports outside client: '+dest); continue; }
    assert(!dest.startsWith('app'+sep) || src.startsWith('app'+sep),src+' must not depend on route');
    if (src.startsWith('shared'+sep)) assert(dest.startsWith('shared'+sep),src+' shared depends upwards');
    if(feature(src) && feature(dest) && feature(src)!==feature(dest)) {
      assert((['shell','auth'].includes(feature(dest)) || (feature(src)==='home' && feature(dest)==='notifications')) && dest===['features',feature(dest),'index.ts'].join(sep),src+' private feature import '+dest);
      assert(!['shell','auth'].includes(feature(src)),src+' foundational feature depends upwards');
    }
  }
});
function readdirSafe(path) { try { readdirSync(path); return true; } catch { return false; } }

import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {swaggerSpec} from '../src/swagger.js';

test('Swagger documents every registered API method and path',()=>{
 const serverSource=readFileSync(new URL('../src/server.js',import.meta.url),'utf8');
 const registered=[...serverSource.matchAll(/route\('(GET|POST|PATCH|DELETE)','([^']+)'/g)]
  .map(([,method,path])=>`${method} ${path.replace(/:([A-Za-z]+)/g,'{$1}')}`).sort();
 const documented=Object.entries(swaggerSpec.paths)
  .flatMap(([path,operations])=>Object.keys(operations).map(method=>`${method.toUpperCase()} ${path}`)).sort();
 assert.deepEqual(documented,registered);
});

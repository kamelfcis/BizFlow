// No external dependencies; verifies all relative imports resolve to files.
import fs from 'node:fs';import path from 'node:path';
let count=0,errors=[];
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(/\.(jsx|js)$/.test(p)){
 const text=fs.readFileSync(p,'utf8');const regex=/\b(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;let m;
 while((m=regex.exec(text))){const target=path.resolve(path.dirname(p),m[1]);if(![target,target+'.jsx',target+'.js',target+'/index.js'].some(fs.existsSync))errors.push(`${p}: missing ${m[1]}`);count++;}
 }}}
walk('client/src');walk('server/src');
if(errors.length){console.error(errors.join('\n'));process.exit(1)}console.log(`Checked ${count} relative imports: all resolved.`);

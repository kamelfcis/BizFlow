import crypto from 'node:crypto';
function b64url(o){return Buffer.from(typeof o==='string'?o:JSON.stringify(o)).toString('base64url');}
export function hashPassword(password) {
  const salt=crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(password,salt,64).toString('hex')}`;
}
export function checkPassword(password,stored) {
  try {const [salt,hex]=stored.split(':'); return crypto.timingSafeEqual(crypto.scryptSync(password,salt,64),Buffer.from(hex,'hex'));} catch {return false;}
}
export function signJwt(user,secret){
  const header=b64url({alg:'HS256',typ:'JWT'}), payload=b64url({sub:user.id,exp:Math.floor(Date.now()/1000)+60*60*24*7});
  const sig=crypto.createHmac('sha256',secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}
export function verifyJwt(token,secret){
  if (!token || typeof token!=='string') return null;
  const parts=token.split('.'); if(parts.length!==3) return null;
  const [head,payload,sig]=parts;
  const correct=crypto.createHmac('sha256',secret).update(`${head}.${payload}`).digest('base64url');
  if(sig.length!==correct.length || !crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(correct))) return null;
  try {const h=JSON.parse(Buffer.from(head,'base64url')), body=JSON.parse(Buffer.from(payload,'base64url'));
    if(h.alg!=='HS256' || !Number.isInteger(body.sub) || body.exp<Math.floor(Date.now()/1000)) return null;
    return body.sub;
  } catch {return null;}
}

const accessKeysets = new Map();

function decodeSegment(encoded) {
  return Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')), char => char.charCodeAt(0));
}

function jwtJson(segment) {
  return JSON.parse(new TextDecoder().decode(decodeSegment(segment)));
}

async function accessKey(issuer, kid) {
  let keyset = accessKeysets.get(issuer);
  if (!keyset || keyset.until <= Date.now()) {
    const response = await fetch(issuer + '/cdn-cgi/access/certs', {redirect:'error', signal:AbortSignal.timeout(5_000)});
    if (!response.ok) return null;
    const {keys} = await response.json();
    if (!Array.isArray(keys)) return null;
    keyset = {keys,until:Date.now() + 5 * 60_000};
    accessKeysets.set(issuer,keyset);
  }
  return keyset.keys.find(key => key.kid === kid && key.kty === 'RSA');
}

export async function standaloneAdmin(request, env) {
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
  const issuer = env.CF_ACCESS_ISSUER;
  const audience = env.CF_ACCESS_AUDIENCE;
  if (!env.ADMIN_EMAIL || !assertion || assertion.length > 10_000 ||
      !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer ?? '') || !audience) return null;
  try {
    const segments = assertion.split('.');
    if (segments.length !== 3) return null;
    const [headerPart,payloadPart,signature] = segments;
    const header = jwtJson(headerPart);
    const claims = jwtJson(payloadPart);
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || claims.iss !== issuer ||
        !Array.isArray(claims.aud) || !claims.aud.includes(audience) ||
        !Number.isInteger(claims.exp) || claims.exp <= now ||
        (claims.nbf !== undefined && (!Number.isInteger(claims.nbf) || claims.nbf > now)) ||
        typeof claims.email !== 'string' || claims.email.toLowerCase() !== env.ADMIN_EMAIL.trim().toLowerCase() ||
        typeof claims.sub !== 'string' || !claims.sub) return null;
    const jwk = await accessKey(issuer, header.kid);
    if (!jwk) return null;
    const algorithm = {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
    const key = await crypto.subtle.importKey('jwk',jwk,algorithm,false,['verify']);
    const signed = new TextEncoder().encode(headerPart + '.' + payloadPart);
    return await crypto.subtle.verify(algorithm,key,decodeSegment(signature),signed) ? claims.sub : null;
  } catch { return null; }
}

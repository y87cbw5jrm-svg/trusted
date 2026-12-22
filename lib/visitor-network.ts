/** Cloudflare shows this address when another site's Worker makes the request, whoever the visitor is. */
const ANOTHER_WORKER='2a06:98c0:3600::103';
/**
 * The visitor's network as Cloudflare reports it: the IPv4 address, or the first half of an IPv6 address,
 * because one connection has all addresses behind it. Null when it's unknown: then everyone would share it.
 */
export function visitorNetwork(req:Request){
 const ip=req.headers.get('cf-connecting-ip')?.trim().toLowerCase();
 if(!ip||ip===ANOTHER_WORKER)return null;
 if(ip.includes('.'))return ip.slice(ip.lastIndexOf(':')+1);
 const [start,end]=ip.split('::').map(part=>part.split(':').filter(Boolean));
 const zeros=end?Array(Math.max(0,8-start.length-end.length)).fill('0'):[];
 return [...start,...zeros,...(end||[])].slice(0,4).map(group=>group.replace(/^0+(?=.)/,'')).join(':');
}

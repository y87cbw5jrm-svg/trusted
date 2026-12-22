import test from 'node:test';
import assert from 'node:assert/strict';
import {visitorNetwork} from '../lib/visitor-network.ts';
const network=ip=>visitorNetwork(new Request('https://trusted.test',{headers:ip?{'cf-connecting-ip':ip}:{}}));
test('a visitor is one IPv4 address or the first half of an IPv6 address',()=>{
 assert.equal(network('203.0.113.7'),'203.0.113.7');assert.equal(network('::ffff:203.0.113.7'),'203.0.113.7');
 for(const ip of ['2001:db8:1:2::1','2001:DB8:1:2:aaaa:bbbb:cccc:dddd','2001:0db8:0001:0002::9'])assert.equal(network(ip),'2001:db8:1:2');
 assert.equal(network('2001:db8::1'),'2001:db8:0:0');assert.notEqual(network('2001:db8:1:3::1'),network('2001:db8:1:2::1'));
});
test('an unknown visitor, or another site’s Worker, is not treated as one network',()=>{
 assert.equal(network(null),null);assert.equal(network('2a06:98c0:3600::103'),null);
});

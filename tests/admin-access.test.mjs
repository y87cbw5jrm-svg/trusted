import test from 'node:test';
import assert from 'node:assert/strict';
import {isAdminEmail,csvCell} from '../lib/admin-access.ts';
test('admin access fails closed and requires an exact allowlisted email',()=>{assert.equal(isAdminEmail(null,'owner@example.com'),false);assert.equal(isAdminEmail('owner@example.com',undefined),false);assert.equal(isAdminEmail('guest@example.com','owner@example.com'),false);assert.equal(isAdminEmail('owner@example.com.attacker.test','owner@example.com'),false);assert.equal(isAdminEmail('OWNER@example.com',' owner@example.com '),true)});
test('CSV export escapes quotes and neutralizes spreadsheet formulas',()=>{assert.equal(csvCell('=HYPERLINK("bad")'),'"\'=HYPERLINK(""bad"")"');assert.equal(csvCell('hello@example.com'),'"hello@example.com"')});

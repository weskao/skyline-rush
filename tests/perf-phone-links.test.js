import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import {phonePerfLinks} from '../scripts/perf-phone-links.mjs';

test('default phone links keep the legacy strip and still work with older comparison builds', () => {
  const links = phonePerfLinks();
  assert.equal(links.query, '?perf');
  assert.equal(links.url('192.0.2.2',5311),'http://192.0.2.2:5311/?perf');
});

test('deep uses one repeatable query on LAN and USB without splitting on ampersand', () => {
  const links=phonePerfLinks('deep');
  assert.equal(links.query,'?perf=deep&seed=12345');
  assert.equal(links.url('192.0.2.2',5310),'http://192.0.2.2:5310/?perf=deep&seed=12345');
  // adb sends its arguments through a remote shell. Verify this URL stays one
  // argument without launching a server, device or the Telegram script.
  assert.equal(links.usbArg(5310),"'http://127.0.0.1:5310/?perf=deep&seed=12345'");
  if(process.platform!=='win32'){
    const shellResult=execFileSync('sh',['-c',`set -- ${links.usbArg(5310)}; printf '%s\\n' "$#" "$1"`],{encoding:'utf8'});
    assert.equal(shellResult,'1\nhttp://127.0.0.1:5310/?perf=deep&seed=12345\n');
  }
});

test('seed matches the game’s uint32 contract and is not silently ignored', () => {
  assert.equal(phonePerfLinks('deep','0').query,'?perf=deep&seed=0');
  assert.equal(phonePerfLinks('deep','4294967295').query,'?perf=deep&seed=4294967295');
  for(const invalid of ['','-1','1.5','4294967296','123&mode=bad',' 5']){
    assert.throws(()=>phonePerfLinks('deep',invalid),/seed/i);
  }
  assert.throws(()=>phonePerfLinks('legacy','5'),/seed/i);
  assert.throws(()=>phonePerfLinks('wrong'),/metrics/i);
});

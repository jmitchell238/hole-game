const { test, describe } = require('node:test');
const assert = require('node:assert');
const { cameFromHub, HUB_URL } = require('../../js/hub.js');

describe('cameFromHub', () => {
  test('opened from the hub', () => {
    assert.ok(cameFromHub('', '?from=hub', null));
    assert.ok(cameFromHub('', '?debug=1&from=hub', null));
    assert.ok(cameFromHub(HUB_URL, '', null));
    assert.ok(cameFromHub(HUB_URL + 'index.html', '', null));
  });
  test('remembered for the visit, after a reload has lost the rest', () => {
    assert.ok(cameFromHub('', '', '1'));
  });
  test('opened any other way', () => {
    assert.ok(!cameFromHub('', '', null));
    assert.ok(!cameFromHub(undefined, undefined, undefined));
    assert.ok(!cameFromHub('', '?from=hubble', null));
    assert.ok(!cameFromHub('https://jmitchell238.github.io/hole-game/', '', null));
    assert.ok(!cameFromHub('https://example.com/?u=' + HUB_URL, '', null));
    assert.ok(!cameFromHub('', '', '0'));
  });
});

import * as assert from 'assert';
import { looksLikeApiKey } from '../../src/utils/apiKey';

suite('looksLikeApiKey', () => {
  test('recognises keys and tokens by their prefix', () => {
    for (const key of ['AIzaSyFAKEFAKEFAKEFAKE', 'AQ.FakeFake12345678901234567890xyzABC', 'sk-fake123', 'sk-ant-fake', 'ya29.fake']) {
      assert.ok(looksLikeApiKey(key), key);
    }
  });

  test('recognises a long random string without a prefix', () => {
    assert.ok(looksLikeApiKey('Fk3J9sLq0ZxP7mW2nB5vC8tY1uR4eH6g'));
  });

  test('accepts real model names', () => {
    for (const model of [
      '',
      'gemini-flash-latest',
      'gemini-2.5-pro',
      'claude-sonnet-5-5',
      'gpt-4o-mini',
      'llama3.1',
      'qwen2.5-coder:7b',
      'models/gemini-1.5-pro-latest',
    ]) {
      assert.ok(!looksLikeApiKey(model), model);
    }
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLAW_MODEL_MAX_BYTES } from './constants.ts';
import { detectModelFile } from './models.ts';

function glbBytes(extra = 32): Buffer {
  const bytes = Buffer.alloc(12 + extra);
  bytes.write('glTF', 0, 'utf8');
  return bytes;
}

describe('claw model upload validation', () => {
  it('accepts a GLB file with the glTF magic header', () => {
    const detected = detectModelFile('bunny.glb', glbBytes());
    assert.equal(detected.ext, 'glb');
    assert.equal(detected.contentType, 'model/gltf-binary');
  });

  it('accepts a binary FBX header', () => {
    const bytes = Buffer.from('Kaydara FBX Binary  \0');
    const detected = detectModelFile('doll.fbx', bytes);
    assert.equal(detected.ext, 'fbx');
  });

  it('rejects the wrong type, empty files, and files over 5 MB', () => {
    assert.throws(() => detectModelFile('notes.txt', Buffer.from('hello world!!')), /glb or .fbx/);
    assert.throws(() => detectModelFile('empty.glb', Buffer.alloc(0)), /empty/);
    assert.throws(() => detectModelFile('huge.glb', glbBytes(CLAW_MODEL_MAX_BYTES)), /5 MB/);
    assert.throws(() => detectModelFile('fake.glb', Buffer.from('not-a-model-file')), /valid GLB/);
  });
});

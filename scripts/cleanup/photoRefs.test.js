import { test } from 'node:test'
import assert from 'node:assert/strict'
import { publicIdFromUrl, addRefs, newRefs, isUsed, groupOf, classify, keepReason, albumOf } from './photoRefs.js'

test('public ids from addresses', () => {
  assert.equal(publicIdFromUrl('https://res.cloudinary.com/c/image/upload/v1712/memorybook/abc/xyz.jpg'), 'memorybook/abc/xyz')
  assert.equal(publicIdFromUrl('https://res.cloudinary.com/c/image/upload/v1712/xyz.webp'), 'xyz')
  assert.equal(publicIdFromUrl('https://res.cloudinary.com/c/image/upload/c_fill,w_200/v3/a/b.png'), 'a/b')
  assert.equal(publicIdFromUrl('https://res.cloudinary.com/c/image/upload/c_fill,w_200/q_auto/a.png'), 'a')
  assert.equal(publicIdFromUrl('https://res.cloudinary.com/c/image/upload/my%20pic.jpg'), 'my pic')
  assert.equal(publicIdFromUrl('https://example.com/image/upload/v1/x.jpg'), null)
  assert.equal(publicIdFromUrl('not a url'), null)
})

test('references from albums and pages', () => {
  const refs = newRefs()
  addRefs({ coverUrl: 'https://res.cloudinary.com/c/image/upload/v1/cover.jpg', theme: { paper: 'img:https://res.cloudinary.com/c/image/upload/v1/paper.jpg' } }, refs)
  addRefs({ background: 'img:https://res.cloudinary.com/c/image/upload/v1/memorybook/a/bg.jpg', elements: [
    { type: 'photo', imageUrl: 'https://res.cloudinary.com/c/image/upload/v1/memorybook/a/p.jpg', storagePath: 'memorybook/a/p' },
    { type: 'photo', storagePath: 'legacy-only-path' },
    { type: 'text', text: 'hello' },
  ] }, refs)
  for (const id of ['cover', 'paper', 'memorybook/a/bg', 'memorybook/a/p', 'legacy-only-path']) assert.ok(refs.ids.has(id), id)
  assert.ok(isUsed({ public_id: 'cover', secure_url: 'x' }, refs))
  assert.ok(!isUsed({ public_id: 'memorybook/a/unused', secure_url: 'y' }, refs))
})

test('groups', () => {
  assert.equal(groupOf('memorybook/a/b'), 'memorybook')
  assert.equal(groupOf('abc123'), 'root')
  assert.equal(groupOf('otherapp/x'), null)
})

test('groups with asset folders', () => {
  assert.equal(groupOf('k2j3h4', 'memorybook/abc'), 'memorybook')
  assert.equal(groupOf('k2j3h4', 'other'), null)
  assert.equal(groupOf('k2j3h4', ''), 'root')
})

test('sorting photos for the report', () => {
  const now = Date.parse('2026-12-01T00:00:00Z')
  const old = '2026-11-01T00:00:00Z', fresh = '2026-11-30T20:00:00Z'
  const photo = (public_id, created_at = old, extra = {}) => ({ public_id, created_at, version: 5, bytes: 100, width: 10, height: 20, secure_url: `https://res.cloudinary.com/c/image/upload/v5/${public_id}.jpg`, ...extra })
  const refs = newRefs()
  addRefs({ imageUrl: 'https://res.cloudinary.com/c/image/upload/v5/memorybook/a1/used.jpg' }, refs)
  const c = classify([
    photo('memorybook/a1/used'),
    photo('memorybook/a1/spare'),
    photo('memorybook/gone/left'),
    photo('memorybook/a1/new', fresh),
    photo('legacy'),
    photo('other-app/x'),
  ], { refs, albumIds: new Set(['a1']) }, now)
  assert.equal(c.total, 6)
  assert.equal(c.totalBytes, 600)
  assert.equal(c.used, 1)
  assert.equal(c.recent, 1)
  assert.equal(c.otherFolders, 1)
  assert.deepEqual(c.unused.map(u => [u.id, u.group, u.album, u.albumGone]), [
    ['memorybook/a1/spare', 'memorybook', 'a1', false],
    ['memorybook/gone/left', 'memorybook', 'gone', true],
    ['legacy', 'root', null, false],
  ])
  assert.equal(c.unused[0].v, 5)
  assert.equal(albumOf({ public_id: 'x', asset_folder: 'memorybook/a9' }), 'a9')
})

test('checking a picked photo again before deleting', () => {
  const now = Date.parse('2026-12-01T00:00:00Z')
  const refs = newRefs()
  refs.ids.add('memorybook/a/used')
  assert.equal(keepReason(undefined, refs, now), 'already gone from the cloud')
  assert.equal(keepReason({ public_id: 'other/x', created_at: '2026-01-01' }, refs, now), 'not a MemoryBook photo')
  assert.equal(keepReason({ public_id: 'memorybook/a/used', created_at: '2026-01-01' }, refs, now), 'an album uses it now')
  assert.equal(keepReason({ public_id: 'memorybook/a/new', created_at: '2026-11-30T12:00:00Z' }, refs, now), 'uploaded in the last day')
  assert.equal(keepReason({ public_id: 'memorybook/a/spare', created_at: '2026-01-01' }, refs, now), null)
})

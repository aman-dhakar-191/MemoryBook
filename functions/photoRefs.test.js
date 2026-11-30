import { test } from 'node:test'
import assert from 'node:assert/strict'
import { publicIdFromUrl, addRefs, newRefs, isUsed, groupOf } from './photoRefs.js'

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

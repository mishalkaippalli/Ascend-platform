import assert from 'node:assert/strict'
import test from 'node:test'
import { areBookFormsEqual, validateBookForm } from '../src/schemas/publisherBookForm.ts'

const form = {
  title: 'Test book',
  description: 'Description',
  authorIds: ['a', 'b'],
  categoryIds: ['fiction'],
  price: '10.00',
  salePrice: '',
  language: 'English',
  previewText: 'a'.repeat(200),
}

test('a free book needs no discount, and a discount must be below the regular price', () => {
  assert.deepEqual(validateBookForm({ ...form, price: '0' }), {})
  assert.deepEqual(validateBookForm({ ...form, salePrice: '9.99' }), {})
  for (const salePrice of ['10', '11', '-1', '9.999']) {
    assert.ok(validateBookForm({ ...form, salePrice }).salePrice)
  }
  assert.ok(validateBookForm({ ...form, price: '1.001' }).price)
})

test('preview length is inclusive from 200 through 5000 after trimming', () => {
  for (const length of [199, 200, 5000, 5001]) {
    const errors = validateBookForm({ ...form, previewText: ' ' + 'a'.repeat(length) + ' ' })
    assert.equal(Boolean(errors.previewText), length < 200 || length > 5000)
  }
})

test('reordering authors leaves the form clean, but changing a field marks it dirty', () => {
  assert.ok(areBookFormsEqual(form, { ...form, authorIds: ['b', 'a'] }))
  assert.deepEqual(form.authorIds, ['a', 'b'])
  assert.equal(areBookFormsEqual(form, { ...form, title: 'New title' }), false)
})

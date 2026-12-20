import test from 'node:test'
import assert from 'node:assert/strict'
import { draftWriter, snapshot, invalidDraft } from '../src/api.js'

test('仅勾选科目进入计算快照，保留无知识点科目和计算权重', () => {
  const exams = [1, 2, 3].map((examId) => ({
    examId,
    selected: examId !== 2,
    usualScore: 70.5,
    passScore: 60,
    currentScore: 0,
  }))
  const rows = exams.map(({ examId: id }) => ({
    id,
    credits: 4,
    finalWeightPercent: 60,
    topics:
      id === 3 ? [] : [{ id: 10 * id, name: '图论', minutes: 30, gain: 6 }],
  }))
  assert.deepEqual(snapshot(rows, { goal: 'B', budgetMinutes: 0, exams }), {
    goal: 'B',
    budgetMinutes: 0,
    exams: [
      {
        examId: 1,
        credits: 4,
        usualScore: 70.5,
        finalWeightPercent: 60,
        currentScore: 0,
        passScore: 60,
        topics: [{ topicId: 10, minutes: 30, gain: 6 }],
      },
      { examId: 3, credits: 4, usualScore: 70.5, finalWeightPercent: 60, currentScore: 0, passScore: 60, topics: [] },
    ],
  })
})
test('失败后重试只保存最新草稿，避免并发覆盖', async () => {
  let reject
  const writes = []
  const writer = draftWriter(
    (value) => {
      writes.push(value)
      if (writes.length === 1)
        return new Promise((_, fail) => {
          reject = fail
        })
    },
    () => {},
  )
  const first = writer.schedule(240)
  writer.schedule(180)
  writer.schedule(0)
  reject(new Error('offline'))
  assert.equal(await first, false)
  assert.deepEqual(writes, [240])
  assert(writer.dirty())
  assert(await writer.flush())
  assert.deepEqual(writes, [240, 0])
  assert(!writer.dirty())
})
test('可保存未估分和零预算的草稿，但拦截小数分和非法及格线', () => {
  const row = { examId: 1, passScore: 60, currentScore: null }
  const draft = { exams: [row], budgetMinutes: 0 }
  assert.equal(invalidDraft(draft), null)
  row.currentScore = 1.5
  assert.equal(invalidDraft(draft).examId, 1)
  row.currentScore = 0
  row.usualScore = 101
  assert.equal(invalidDraft(draft).examId, 1)
  row.usualScore = 0
  row.passScore = 60.5
  assert.equal(invalidDraft(draft), null)
  row.passScore = 0
  assert.equal(invalidDraft(draft).examId, 1)
})

export const base = '/api/v1'
export async function request(path, method = 'GET', body, signal) {
  const timer = new AbortController()
  const timeout = setTimeout(() => timer.abort(), 20000)
  const cancel = () => timer.abort()
  signal?.addEventListener('abort', cancel)
  try {
    const response = await fetch(base + path, {
      method,
      signal: timer.signal,
      cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: JSON.stringify(body),
    })
    if (response.status === 204) return
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload) {
      const err = new Error(
        payload?.detail ||
          `无法访问规划服务（HTTP ${response.status}）。请检查后端后重试。`,
      )
      err.problem = payload
      throw err
    }
    return payload
  } catch (e) {
    if (e.name === 'AbortError' || e instanceof TypeError)
      throw new Error('服务无响应，请检查后端连接后重试。')
    throw e
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', cancel)
  }
}
export async function load() {
  const [exams, draft] = await Promise.all([
    request('/exams'),
    request('/planning-input'),
  ])
  if (
    exams.length !== draft.exams.length ||
    exams.some((e) => !draft.exams.some((d) => d.examId === e.id))
  )
    throw new Error('考试清单已变化，请重新加载。')
  const rows = await Promise.all(
    exams.map(async (exam) => ({
      ...exam,
      topics: await request(`/exams/${exam.id}/topics`),
    })),
  )
  return { rows, draft }
}
// 只允许一个草稿写请求在途；连续编辑合并为最新整份输入。
export function draftWriter(write, status) {
  let pending = null,
    running = null
  function flush() {
    if (running) return running
    if (pending === null) return Promise.resolve(true)
    status('saving')
    running = (async () => {
      try {
        while (pending !== null) {
          const next = pending
          await write(next)
          if (next === pending) pending = null
        }
        status('saved')
        return true
      } catch (e) {
        status('failed', e)
        return false
      } finally {
        running = null
      }
    })()
    return running
  }
  return {
    schedule(value) {
      pending = value
      return flush()
    },
    flush,
    dirty: () => pending !== null,
  }
}
export function activeRows(rows, draft) {
  const inputs = new Map(draft.exams.map((e) => [e.examId, e]))
  return rows
    .filter((r) => inputs.get(r.id)?.selected)
    .map((r) => ({ ...r, ...inputs.get(r.id) }))
}
export function snapshot(rows, draft) {
  const { budgetMinutes, goal } = draft
  return {
    budgetMinutes,
    goal,
    exams: activeRows(rows, draft).map(
      ({ id, credits, finalWeightPercent, usualScore, currentScore, passScore, topics }) => ({
        examId: id,
        credits,
        finalWeightPercent,
        usualScore,
        currentScore,
        passScore,
        topics: topics.map(({ id, minutes, gain }) => ({
          topicId: id,
          minutes,
          gain,
        })),
      }),
    ),
  }
}

export function invalidDraft(draft) {
  const valid = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max
  if (
    draft.budgetMinutes !== null &&
    !valid(draft.budgetMinutes, 0, Number.MAX_SAFE_INTEGER)
  )
    return { message: '时间预算必须是非负整数分钟。' }
  for (const row of draft.exams) {
    if (!Number.isFinite(row.passScore) || row.passScore < 1 || row.passScore > 100)
      return { examId: row.examId, message: '总评及格线须在 1–100 之间。' }
    if (row.usualScore != null && (!Number.isFinite(row.usualScore) || row.usualScore < 0 || row.usualScore > 100))
      return { examId: row.examId, message: '平时估分须在 0–100 之间。' }
    if (row.currentScore !== null && !valid(row.currentScore, 0, 100))
      return { examId: row.examId, message: '估分须为 0–100 的整数。' }
  }
  return null
}

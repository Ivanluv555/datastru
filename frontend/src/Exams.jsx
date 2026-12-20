import TopicTable from './TopicTable'
import {
  Icon,
  Actions,
  Badge,
  Next,
  NumberField,
  subjectColor,
} from './ui'
export function Exams({ rows, active, select, open, go, total, count }) {
  const add = (
    <button className="primary" onClick={() => open({})}>
      <Icon name="plus" />
      新增考试
    </button>
  )
  if (!rows.length)
    return (
      <section className="card first-exam">
        <div className="sheet">
          <Icon name="calendar" size={42} />
        </div>
        <h2>添加第一门考试</h2>
        <p>先记下考试安排，估分和知识点可以稍后再填。</p>
        {add}
      </section>
    )
  const breakdown = active
    .map((c) => ({
      ...c,
      minutes: c.topics.reduce((a, x) => a + x.minutes, 0),
    }))
    .filter((c) => c.minutes)
  return (
    <>
      <section className="card">
        <div className="head">
          <div className="row">
            <h2>我的考试</h2>
            <span className="chip">{rows.length} 门</span>
          </div>
          {add}
        </div>
        <table>
          <thead>
            <tr>
              <th>
                <input
                  ref={(el) => {
                    if (el)
                      el.indeterminate =
                        active.length > 0 && active.length < rows.length
                  }}
                  aria-label="全选"
                  type="checkbox"
                  checked={active.length === rows.length}
                  onChange={(e) => select(null, e.target.checked)}
                />
              </th>
              <th>科目名</th>
              <th>考试日期 ↑</th>
              <th>学分</th>
              <th>期末占比</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={'选择' + c.name}
                    checked={active.some((a) => a.id === c.id)}
                    onChange={(e) => select(c.id, e.target.checked)}
                  />
                </td>
                <td>
                  <div className="subject">
                    <Badge id={c.id} />
                    {c.name}
                  </div>
                </td>
                <td>{c.examDate}</td>
                <td data-l="学分">{c.credits}</td>
                <td data-l="期末占比">{c.finalWeightPercent}%</td>
                <td>
                  <Actions
                    label={c.name}
                    onEdit={() => open({ exam: c })}
                    onDelete={() => open({ exam: c, remove: true })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="bottom">
          <div className="row">
            <strong>
              已选 <b>{active.length}</b> 门
            </strong>
            <small>
              {active.length
                ? `${count} 个知识点，共 ${total} 分钟`
                : '请先选择至少一门考试'}
            </small>
          </div>
          <Next disabled={!active.length} onClick={() => go(1)}>
            开始规划
          </Next>
        </div>
      </section>
      {total > 0 && (
        <section className="summary">
          <div className="row between">
            <h3>所选科目复习量</h3>
            <small>按科目查看复习用时</small>
          </div>
          <div className="composition" aria-hidden="true">
            {breakdown.map((c) => (
              <i
                key={c.id}
                style={{ flex: c.minutes, background: subjectColor(c.id) }}
              />
            ))}
          </div>
          <div className="legend">
            {breakdown.map((c) => (
              <span key={c.id}>
                <i style={{ background: subjectColor(c.id) }} />
                {c.name}　{c.minutes} 分钟
              </span>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
export function Prepare({
  active,
  current,
  setSubject,
  open,
  editRow,
  editor,
  commit,
  writer,
  go,
  count,
  total,
}) {
  const c = current
  return (
    <>
      <div className="tabs">
        {active.map((s) => (
          <button
            key={s.id}
            className={c.id === s.id ? 'on' : ''}
            aria-pressed={c.id === s.id}
            disabled={!!editor}
            onClick={() => setSubject(s.id)}
          >
            <Badge id={s.id} />
            {s.name}
          </button>
        ))}
      </div>
      <section className="card">
        <div className="pad stack">
          <div className="grid grade-fields">
            <NumberField
              key={'usual' + c.id}
              label="平时估分（默认 75 分）"
              value={c.usualScore}
              decimal
              max={100}
              onChange={(usualScore) => editRow(c.id, { usualScore })}
              onBlur={() => {
                if (c.usualScore == null) editRow(c.id, { usualScore: 75 })
              }}
            />
            <NumberField
              key={'score' + c.id}
              label="当前卷面估分（0–100）"
              value={c.currentScore}
              max={100}
              onChange={(currentScore) => editRow(c.id, { currentScore })}
            />
            <NumberField
              key={'pass' + c.id}
              label="总评及格线（1–100）"
              decimal
              min={1}
              max={100}
              value={c.passScore}
              onChange={(passScore) => editRow(c.id, { passScore })}
            />
          </div>
          <small>
            预计总评 = 平时估分 × {Number((100 - c.finalWeightPercent).toFixed(10))}% + 卷面估分 × {c.finalWeightPercent}%。
            总评达线即可获得 {c.credits} 学分，不另设卷面及格线。
          </small>
          <TopicTable key={c.id} exam={c} editor={editor} open={open} commit={commit} writer={writer} />
        </div>
        <div className="bottom">
          <div>
            {active.length} 门科目 · {count} 个知识点　共 <b>{total}</b> 分钟
          </div>
          <Next disabled={!!editor} onClick={() => go(2)}>设置时间与目标</Next>
        </div>
      </section>
    </>
  )
}

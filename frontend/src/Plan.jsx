import { Icon, Next, NumberField } from './ui'
const goals = {
  A: ['加权成绩最大化', '优先提高加权平均分，提升相同时选学分更多的方案。'],
  B: ['获得学分最大化', '优先获得更多学分，学分相同时选加权平均分更高的方案。'],
}
export function Settings({
  draft,
  active,
  count,
  total,
  change,
  go,
  calculate,
  loading,
  stale,
  error,
  invalid,
}) {
  const { budgetMinutes: time, goal } = draft
  const d = total - time,
    missing = active.find((c) => c.usualScore == null || c.currentScore == null || !c.passScore)
  const hint = invalid
    ? invalid.message
    : !count
      ? '请先添加知识点。'
      : missing
        ? `请补全「${missing.name}」的平时估分、卷面估分和总评及格线。`
        : null
  return (
    <>
      <section className="card">
        <div className="pad grid" id="settings">
          <div className="stack">
            <h2>今晚可用时间</h2>
            <div className="big">
              <NumberField
                label="时间预算（分钟）"
                value={time}
                onChange={(budgetMinutes) =>
                  change({ ...draft, budgetMinutes })
                }
              />
            </div>
            <div>
              {active.length} 门科目 · {count} 个知识点，共需 {total} 分钟
              <div id="delta" className={d > 0 ? 'warn' : 'green'}>
                {time == null
                  ? ''
                  : d > 0
                    ? `超出预算 ${d} 分钟，需做取舍。`
                    : d < 0
                      ? `富余 ${-d} 分钟`
                      : '时间刚好够用'}
              </div>
            </div>
          </div>
          <div className="stack">
            <h2>选择规划目标</h2>
            <div id="choices" className="stack">
              {Object.entries(goals).map(([g, [title, help]]) => (
                <button
                  key={g}
                  className={'choice ' + (goal === g ? 'on' : '')}
                  aria-pressed={goal === g}
                  onClick={() => goal !== g && change({ ...draft, goal: g })}
                >
                  <i>{g}</i>
                  <span>
                    {title}
                    <small>{help}</small>
                  </span>
                  {goal === g && <Icon name="check" />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="bottom">
          <button onClick={() => go(1)}>修改复习内容</button>
          <Next
            disabled={loading || !!hint || time == null || !goal}
            onClick={calculate}
          >
            {loading ? '计算中…' : stale ? '重新计算' : '生成复习方案'}
          </Next>
        </div>
      </section>
      <div id="output" aria-live="polite">
        <div className="card pad row between">
          <span className="break">
            {stale && '原方案已失效，请重新计算。 '}
            {error ||
              hint ||
              (!goal
                ? '请选择规划目标。'
                : '可部分复习。每项按投入时间比例估算增益，向下取整。同等效果优先省时。')}
          </span>
          {hint && !invalid && (
            <button
              className="outline"
              onClick={() => go(1, invalid?.examId ?? missing?.id)}
            >
              去填写
            </button>
          )}
        </div>
      </div>
    </>
  )
}
export function Report({ result: r, active, adjust }) {
  const allocations = new Map(r.allocations.map((a) => [a.topicId, a]))
  const topics = active.flatMap((c) =>
    c.topics.map((t) => ({ ...t, course: c.name, part: allocations.get(t.id) })),
  )
  function group(yes) {
    const ids = new Set(yes ? r.recommendedTopicIds : r.deferredTopicIds),
      rows = topics.filter((t) => ids.has(t.id))
    return (
      <>
        <h3 className={yes ? 'green' : 'sub'}>
          {yes ? '推荐复习' : '暂缓'}　{rows.length} 项
        </h3>
        {rows.length ? (
          rows.map((x) => (
            <div className="line row between" key={x.id}>
              <div>
                <strong>{x.name}</strong>
                <br />
                <small>
                  {x.course}
                  {x.part?.minutes < x.minutes && '（部分复习）'}
                </small>
              </div>
              <div className="row">
                <span>
                  {x.part?.minutes < x.minutes && `${x.part.minutes} / `}
                  {x.minutes} 分钟
                </span>
                <b className={yes ? 'green' : 'sub'}>+{x.part?.gain ?? x.gain} 分</b>
              </div>
            </div>
          ))
        ) : (
          <small>
            {yes ? '当前预算内无法再提高预计成绩。' : '没有暂缓项'}
          </small>
        )}
      </>
    )
  }
  return (
    <div id="output" aria-live="polite">
      <div className="row between">
        <h2 className="row">
          复习方案
          <span className="chip">
            {r.goal} · {goals[r.goal][0]}
          </span>
        </h2>
        <button className="outline" onClick={adjust}>
          调整并重算
        </button>
      </div>
      <div className="card pad stats">
        {['已用时间', '剩余时间', '加权平均分提升', '预计获得学分'].map((l, i) => (
          <div key={l}>
            <small>{l}</small>
            <strong className={i >= 2 ? 'accent' : ''}>
              {
                [
                  r.usedMinutes + ' 分钟',
                  r.remainingMinutes + ' 分钟',
                  '+' + r.averageGain + ' 分',
                  `${r.earnedCredits} / ${r.totalCredits}`,
                ][i]
              }
            </strong>
            {i === 2 && <small>加权收益 {r.weightedGain}</small>}
            {i === 3 && <small>原有 {r.currentCredits}，新增 {r.addedCredits} 学分</small>}
          </div>
        ))}
      </div>
      <div className="grid">
        <div className="card pad stack">
          {group(true)}
          {group(false)}
          <small>部分复习显示分配时间 / 完整耗时，卷面增益按比例向下取整。暂缓项不计入方案。卷面最高 100 分。</small>
          <small>加权收益为各科总评提升乘以学分后求和，再除以所选总学分即为加权平均分提升。</small>
        </div>
        <div className="card pad stack">
          <h3>课程总评 · 预计通过 {r.passedCount} / {r.examCount} 门</h3>
          <small className="score-key">
            <span>当前总评</span>
            <span>总评提升</span>
            <span>及格线</span>
          </small>
          {r.scores.map(
            ({ examId, currentScore, estimatedScore, passScore, currentGrade, estimatedGrade, earnedCredits }) => (
              <div className="break" key={examId}>
                <div className="row between">
                  <b>{active.find((c) => c.id === examId)?.name}</b>
                  <small>
                    总评 {currentGrade} →{' '}
                    <b
                      className={
                        earnedCredits > 0 ? 'green' : 'danger'
                      }
                    >
                      {estimatedGrade}
                    </b>
                  </small>
                </div>
                <div className="track">
                  <i style={{ width: currentGrade + '%' }} />
                  <b
                    style={{
                      left: currentGrade + '%',
                      width: estimatedGrade - currentGrade + '%',
                    }}
                  />
                  <em style={{ left: passScore + '%' }} />
                </div>
                <small>卷面 {currentScore} → {estimatedScore}　总评及格线 {passScore}　获得 {earnedCredits} 学分</small>
              </div>
            ),
          )}
          <small>卷面合计提升 {r.totalGain} 分。按未舍入的总评判断是否获得学分。</small>
        </div>
      </div>
    </div>
  )
}

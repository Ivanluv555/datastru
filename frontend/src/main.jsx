import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import {
  load,
  request,
  draftWriter,
  snapshot,
  activeRows,
  base,
  invalidDraft,
} from './api'
import { Icon } from './ui'
import Editor from './Editor'
import { Exams, Prepare } from './Exams'
import { Settings, Report } from './Plan'
import logo from './logo.svg'
import './styles.css'

const steps = [
  [
    '考试清单',
    '今晚复习哪几门？',
    '按考试日期查看各科安排，勾选今晚要复习的科目。',
  ],
  ['准备规划', '准备复习内容', '确认平时估分，填写卷面估分和知识点，再设置时间与目标。'],
  ['查看方案', '设置时间与目标', '输入今晚能复习的分钟数，再选择规划目标。'],
]
function replaceRow(rows, old, updated) {
  return updated
    ? old
      ? rows.map((r) => (r.id === old.id ? updated : r))
      : [...rows, updated]
    : rows.filter((r) => r.id !== old.id)
}
function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [rows, setRows] = useState([]),
    [draft, setDraft] = useState({ exams: [] }),
    [ready, setReady] = useState(false),
    [connection, setConnection] = useState('')
  const [step, setStep] = useState(0),
    [subject, setSubject] = useState(null),
    [editor, open] = useState(null)
  const [result, setResult] = useState(null),
    [stale, setStale] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState('')
  const [save, setSave] = useState({ status: 'saved' }),
    pending = useRef(null)
  const [writer] = useState(() =>
    draftWriter(
      (data) => request('/planning-input', 'PUT', data),
      (status, err) => setSave({ status, err }),
    ),
  )
  const active = activeRows(rows, draft),
    current = active.find((c) => c.id === subject) || active[0],
    topics = active.flatMap((c) => c.topics),
    total = topics.reduce((a, t) => a + t.minutes, 0),
    count = topics.length
  const invalid = invalidDraft(draft)
  const editingTopic = !!editor?.inline
  async function start() {
    setConnection('')
    try {
      const data = await load()
      setRows(data.rows)
      setDraft(data.draft)
      setReady(true)
    } catch (e) {
      setConnection(e.message)
    }
  }
  useEffect(() => {
    start()
  }, [])
  useEffect(() => {
    function warn(e) {
      if (writer.dirty() || invalid || editingTopic) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [writer, invalid, editingTopic])
  function cancel() {
    pending.current?.abort()
    pending.current = null
    setLoading(false)
    setError('')
  }
  function invalidate() {
    cancel()
    if (result) setStale(true)
    setResult(null)
  }
  function go(n, id) {
    cancel()
    setStep(n)
    if (id) setSubject(id)
    window.scrollTo(0, 0)
  }
  function change(next) {
    invalidate()
    setDraft(next)
    if (!invalidDraft(next)) writer.schedule(next)
  }
  function editRow(id, patch) {
    change({
      ...draft,
      exams: draft.exams.map((e) =>
        id === null || e.examId === id ? { ...e, ...patch } : e,
      ),
    })
  }
  function commit(updated) {
    const { exam, topic } = editor
    if (topic !== undefined) {
      setRows(
        rows.map((r) =>
          r.id === exam.id
            ? { ...r, topics: replaceRow(r.topics, topic, updated) }
            : r,
        ),
      )
      invalidate()
    } else {
      if (exam && updated && (exam.credits !== updated.credits ||
          exam.finalWeightPercent !== updated.finalWeightPercent)) invalidate()
      setRows(
        replaceRow(
          rows,
          exam,
          updated && { ...updated, topics: exam?.topics ?? [] },
        ).sort((a, b) => a.examDate.localeCompare(b.examDate) || a.id - b.id),
      )
      if (!exam)
        setDraft({
          ...draft,
          exams: [
            ...draft.exams,
            {
              examId: updated.id,
              selected: false,
              currentScore: null,
              usualScore: 75,
              passScore: 60,
            },
          ],
        })
      if (!updated) {
        change({
          ...draft,
          exams: draft.exams.filter((d) => d.examId !== exam.id),
        })
      }
    }
    open(null)
  }
  async function calculate() {
    const controller = new AbortController()
    pending.current = controller
    setLoading(true)
    setError('')
    try {
      if (!(await writer.flush()) || controller.signal.aborted) return
      const data = await request(
        '/plans/calculate',
        'POST',
        snapshot(rows, draft),
        controller.signal,
      )
      if (!controller.signal.aborted) {
        setResult(data)
        setStale(false)
        window.scrollTo(0, 0)
      }
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e.problem?.errors?.[0]?.message || e.message)
    } finally {
      if (pending.current === controller) {
        setLoading(false)
        pending.current = null
      }
    }
  }
  const shared = { rows, active, go, open, count, total },
    failed = save.status === 'failed'
  const navigation = (
    <nav aria-label="规划步骤">
      {steps.map(([s], i) => (
        <button
          key={s}
          className={step === i ? 'on' : ''}
          aria-current={step === i ? 'step' : undefined}
          disabled={!ready || editingTopic}
          onClick={() => {
            setMenuOpen(false)
            go(i)
          }}
        >
          <span aria-hidden="true">{i + 1}</span>
          {s}
        </button>
      ))}
    </nav>
  )
  return (
    <>
      <header>
        <button
          className="menu-toggle"
          aria-label="打开规划步骤"
          aria-haspopup="dialog"
          onClick={() => setMenuOpen(true)}
        >
          <Icon name="menu" size={22} />
        </button>
        <div className="brand">
          <img src={logo} width="33" alt="" />
          期末复习快速规划
        </div>
        {navigation}
        <small className="saved" role="status">
          {!ready ? (
            connection ? (
              '服务未连接'
            ) : (
              '正在连接…'
            )
          ) : editingTopic ? (
            '知识点待保存'
          ) : invalid ? (
            '输入未完成'
          ) : failed ? (
            '保存失败'
          ) : save.status === 'saving' ? (
            '正在保存…'
          ) : (
            <>
              <Icon name="check" size={16} />
              已保存到本机
            </>
          )}
        </small>
      </header>
      {menuOpen && (
        <dialog
          className="step-menu"
          ref={(el) => el?.showModal()}
          aria-label="规划步骤"
          onClose={() => setMenuOpen(false)}
          onClick={(e) => {
            if (e.clientX > e.currentTarget.getBoundingClientRect().right)
              e.currentTarget.close()
          }}
        >
          <div className="row between">
            <strong>规划步骤</strong>
            <button aria-label="关闭菜单" onClick={() => setMenuOpen(false)}>
              <Icon name="close" />
            </button>
          </div>
          {navigation}
        </dialog>
      )}
      <main>
        <div className="workspace">
          {!(result && step === 2) && (
            <section className="hero">
              <div id="intro">
                <h1>{steps[step][1]}</h1>
                <p>{steps[step][2]}</p>
              </div>
            </section>
          )}
          {!ready ? (
            <section className="card empty" role="status">
              {connection ? (
                <>
                  <h2>暂时无法连接规划服务</h2>
                  <p>{connection}</p>
                  <small>
                    请确认 Spring Boot 已启动，并能访问 {base}/exams。
                  </small>
                  <button className="primary" onClick={start}>
                    重新连接
                  </button>
                </>
              ) : (
                '正在读取考试和规划输入…'
              )}
            </section>
          ) : (
            <>
              {(failed || invalid) && (
                <div className="notice row between" role="alert">
                  <span>
                    {invalid
                      ? (invalid.examId
                          ? '「' +
                            rows.find((r) => r.id === invalid.examId)?.name +
                            '」'
                          : '') +
                        invalid.message +
                        ' 修改暂未保存。'
                      : save.err.message}
                  </span>
                  {invalid ? (
                    <button
                      disabled={editingTopic}
                      onClick={() => {
                        if (invalid.examId) {
                          editRow(invalid.examId, { selected: true })
                          go(1, invalid.examId)
                        } else go(2)
                      }}
                    >
                      去填写
                    </button>
                  ) : save.err.problem?.code === 'EXAM_SET_CHANGED' ? (
                    <button onClick={() => location.reload()}>重新加载</button>
                  ) : (
                    <button onClick={writer.flush}>重试保存</button>
                  )}
                </div>
              )}
              <div id="page">
                {step === 0 ? (
                  <Exams
                    {...shared}
                    select={(id, selected) => editRow(id, { selected })}
                  />
                ) : !active.length ? (
                  <div className="card empty">
                    请先选择至少一门考试
                    <button className="outline" onClick={() => go(0)}>
                      返回考试清单
                    </button>
                  </div>
                ) : step === 1 ? (
                  <Prepare
                    {...shared}
                    current={current}
                    editor={editingTopic ? editor : null}
                    commit={commit}
                    writer={writer}
                    setSubject={setSubject}
                    editRow={editRow}
                  />
                ) : result ? (
                  <Report
                    result={result}
                    active={active}
                    adjust={() => {
                      setResult(null)
                      setStale(true)
                      window.scrollTo(0, 0)
                    }}
                  />
                ) : (
                  <Settings
                    {...shared}
                    draft={draft}
                    invalid={invalid}
                    change={change}
                    calculate={calculate}
                    loading={loading}
                    stale={stale}
                    error={error}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </main>
      {editor && !editingTopic && (
        <Editor
          {...editor}
          writer={writer}
          close={() => open(null)}
          commit={commit}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)

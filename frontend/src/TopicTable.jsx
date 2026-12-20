import { useState } from 'react'
import { request } from './api'
import { Actions, Icon } from './ui'

export default function TopicTable({ exam, editor, open, commit, writer }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const rows = editor && !editor.topic ? [...exam.topics, {}] : exam.topics

  function edit(topic) {
    setError('')
    open({ exam, topic, inline: true })
  }
  function cancel() {
    if (!busy) open(null)
  }
  async function save(event) {
    event.preventDefault()
    if (!editor || busy) return
    const fields = new FormData(event.currentTarget)
    const name = fields.get('name').trim()
    const minutes = Number(fields.get('minutes'))
    const gain = Number(fields.get('gain'))
    const id = editor.topic?.id
    if (!name) return setError('请填写知识点名称。')
    if (exam.topics.some((x) => x.id !== id && x.name === name))
      return setError('本科已有同名知识点，请修改名称。')
    if (!Number.isSafeInteger(minutes) || minutes < 1)
      return setError('耗时须为正整数分钟。')
    if (!Number.isInteger(gain) || gain < 1 || gain > 100)
      return setError('预计增益须为 1–100 的整数。')
    setBusy(true)
    setError('')
    try {
      if (!(await writer.flush())) throw new Error('规划草稿尚未保存，请先重试保存。')
      const path = `/exams/${exam.id}/topics` + (id ? `/${id}` : '')
      commit(await request(path, id ? 'PUT' : 'POST', { name, minutes, gain }))
    } catch (err) {
      setError(err.problem?.errors?.[0]?.message || err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="row between">
        <h2>本门课的知识点</h2>
        <button className="outline" disabled={!!editor} onClick={() => edit(null)}>
          <Icon name="plus" />添加知识点
        </button>
      </div>
      <form className="topics" noValidate onSubmit={save}
        onKeyDown={(e) => {
          if (editor && e.key === 'Escape' && !e.nativeEvent.isComposing) cancel()
        }}>
        <table aria-label="知识点">
          <thead>
            <tr>
              <th>知识点名称</th>
              <th>耗时（分钟）</th>
              <th>预计增益（分）</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => editor && editor.topic?.id === x.id ? (
              <tr key="editing" className="editing">
                <td>
                  <input autoFocus required name="name" aria-label="知识点名称" placeholder="知识点名称"
                    defaultValue={x.name} disabled={busy} />
                </td>
                <td data-l="耗时（分钟）">
                  <input required name="minutes" type="number" min="1" aria-label="耗时（分钟）"
                    placeholder="分钟" defaultValue={x.minutes} disabled={busy} />
                </td>
                <td data-l="预计增益（分）">
                  <input required name="gain" type="number" min="1" max="100" aria-label="预计增益（分）"
                    placeholder="1–100" defaultValue={x.gain} disabled={busy} />
                </td>
                <td>
                  <div className="row">
                    <button type="submit" className="primary" disabled={busy} aria-label="保存知识点">
                      {busy ? '保存中' : '保存'}
                    </button>
                    <button type="button" onClick={cancel} disabled={busy}>取消</button>
                  </div>
                </td>
              </tr>
            ) : (
              <tr key={x.id}>
                <td><strong>{x.name}</strong></td>
                <td data-l="耗时（分钟）">{x.minutes}</td>
                <td data-l="预计增益（分）"><b className="green">+{x.gain}</b></td>
                <td>
                  {!editor && <Actions label={x.name} onEdit={() => edit(x)}
                    onDelete={() => open({ exam, topic: x, remove: true })} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <div className="empty">本门课暂无知识点，点击「添加知识点」新增一行。</div>}
        {editor && (error
          ? <span className="error" role="alert">{error}</span>
          : <small>回车保存，Esc 取消。保存后可切换科目或继续规划。</small>)}
      </form>
    </>
  )
}

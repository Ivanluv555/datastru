import { useRef, useState, useEffect } from 'react'
import { Icon } from './ui'
import { request } from './api'

function formatDate(date) {
  return date.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$1年$2月$3日')
}

function normalizeDate(value) {
  const parts =
    /^(\d{4})年(\d{1,2})月(\d{1,2})日$/.exec(value) ??
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!parts || parts[1] === '0000') return null
  const [, year, month, day] = parts
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  const date = new Date(`${iso}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(iso)
    ? iso
    : null
}

export default function Editor({ exam, topic, remove, close, commit, writer }) {
  const dialog = useRef(null),
    dateField = useRef(null),
    datePicker = useRef(null),
    [busy, setBusy] = useState(false),
    [errors, setErrors] = useState({})
  const isTopic = topic !== undefined,
    record = (isTopic ? topic : exam) || {},
    kind = isTopic ? '知识点' : '考试'
  const title =
    (remove ? '删除' : record.id ? '编辑' : '新增') + kind
  useEffect(() => {
    dialog.current.showModal()
  }, [])
  function field(
    key,
    label,
    type = 'number',
    min = 1,
    max = Number.MAX_SAFE_INTEGER,
    step = 1,
  ) {
    return (
      <label>
        {label}
        <input
          required
          name={key}
          type={type}
          placeholder="请输入"
          defaultValue={record[key] ?? ''}
          {...(type === 'number' ? { min, max, step } : {})}
          aria-invalid={!!errors[key]}
        />
        <span className="error">{errors[key]}</span>
      </label>
    )
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const data = {},
      issues = {}
    for (const el of e.currentTarget.querySelectorAll('input[name]')) {
      const v = el.value.trim()
      data[el.name] = el.type === 'number' ? Number(v) : v
      if (!v) issues[el.name] = '请填写此项'
      else if (el.name === 'examDate') {
        data.examDate = normalizeDate(v)
        if (!data.examDate)
          issues.examDate = '请输入有效日期，例如 2027年01月13日。'
      } else if (el.name === 'credits' && Number(v) <= 0)
        issues.credits = '学分必须大于 0'
      else if (!el.validity.valid)
        issues[el.name] =
          `请填写${el.max === '100' ? el.min + '–100 的' : '正'}${el.step === 'any' ? '数值' : '整数'}`
    }
    setErrors(issues)
    if (Object.keys(issues).length) return
    setBusy(true)
    try {
      if (!(await writer.flush()))
        throw new Error('当前规划尚未保存，请先重试保存。')
      const path =
        (isTopic ? `/exams/${exam.id}/topics` : '/exams') +
        (record.id ? '/' + record.id : '')
      const updated = await request(
        path,
        remove ? 'DELETE' : record.id ? 'PUT' : 'POST',
        remove ? undefined : data,
      )
      commit(updated)
    } catch (err) {
      const fields = { form: err.message }
      for (const issue of err.problem?.errors || [])
        fields[issue.pointer.slice(1)] = issue.message
      setErrors(fields)
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <form noValidate onSubmit={submit}>
        <div className="row between">
          <h2 id="dialog-title">{title}</h2>
          <button
            type="button"
            disabled={busy}
            aria-label="关闭"
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </div>
        {remove ? (
          <p className="break">
            确认删除「{record.name}」
            {!isTopic && `及关联的 ${exam.topics.length} 个知识点`}
            ？删除后无法恢复。
          </p>
        ) : (
          <>
            {field('name', '科目名', 'text')}
            <div>
              <label htmlFor="exam-date">考试日期</label>
              <div className="exam-date">
                <input
                  ref={dateField}
                  id="exam-date"
                  type="text"
                  name="examDate"
                  required
                  placeholder="请选择"
                  defaultValue={formatDate(record.examDate ?? '')}
                  aria-invalid={!!errors.examDate}
                  aria-describedby={
                    errors.examDate ? 'exam-date-error' : undefined
                  }
                  onBlur={(e) => {
                    const iso = normalizeDate(e.currentTarget.value.trim())
                    if (iso) e.currentTarget.value = formatDate(iso)
                  }}
                />
                {typeof HTMLInputElement.prototype.showPicker === 'function' && (
                  <>
                    <input
                      ref={datePicker}
                      className="exam-date-native"
                      type="date"
                      tabIndex={-1}
                      aria-hidden="true"
                      onChange={(e) => {
                        dateField.current.value = formatDate(e.currentTarget.value)
                      }}
                    />
                    <button
                      className="exam-date-button"
                      type="button"
                      aria-label="打开考试日期日历"
                      onClick={() => {
                        const picker = datePicker.current
                        picker.value =
                          normalizeDate(dateField.current.value.trim()) ?? ''
                        picker.showPicker()
                      }}
                    >
                      <Icon name="calendar" />
                    </button>
                  </>
                )}
              </div>
              <span className="error" id="exam-date-error">
                {errors.examDate}
              </span>
            </div>
            <div className="grid">
              {field(
                'credits',
                '科目学分',
                'number',
                0,
                Number.MAX_SAFE_INTEGER,
                'any',
              )}
              {field(
                'finalWeightPercent',
                '期末占总评比例 (%)',
                'number',
                0,
                100,
                'any',
              )}
            </div>
          </>
        )}
        {errors.form && (
          <p className="error" role="alert">
            {errors.form}
          </p>
        )}
        <div className="row end">
          <button type="button" disabled={busy} onClick={close}>
            取消
          </button>
          <button
            disabled={busy}
            className={'primary ' + (remove ? 'remove' : '')}
          >
            {busy ? '提交中…' : remove ? '确认删除' : '保存' + kind}
          </button>
        </div>
      </form>
    </dialog>
  )
}

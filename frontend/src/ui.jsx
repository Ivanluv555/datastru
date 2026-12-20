const paths = {
  menu: 'M3 5h18M3 12h18M3 19h18',
  calendar:
    'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 4h1m3 0h1m3 0h1m-9 3h1m3 0h1',
  check: 'M3 12l6 6L21 5',
  plus: 'M5 12h14M12 5v14',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  edit: 'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15z',
  del: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  book: 'M6 3h13v18H6a2 2 0 0 1 0-4h13M4 19V5a2 2 0 0 1 2-2m3 0v8l3-2 3 2V3',
  close: 'M5 5l14 14M19 5 5 19',
}

export function Icon({ name, size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
const inks = ['#185bd4', '#167868', '#b45a1d', '#6748c8', '#b3426e']
export function subjectColor(id) {
  return inks[(id - 1) % inks.length]
}
export function Badge({ id }) {
  return (
    <span className="icon" style={{ color: subjectColor(id) }}>
      <Icon name="book" size={20} />
    </span>
  )
}
export function Actions({ label, onEdit, onDelete }) {
  return (
    <div className="actions">
      <button type="button" title="编辑" aria-label={'编辑' + label} onClick={onEdit}>
        <Icon name="edit" />
      </button>
      <button type="button" title="删除" aria-label={'删除' + label} onClick={onDelete}>
        <Icon name="del" />
      </button>
    </div>
  )
}
export function Next({ children, ...props }) {
  return (
    <button className="primary" {...props}>
      {children}
      <Icon name="arrow" />
    </button>
  )
}
export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  decimal = false,
  onBlur,
  max = Number.MAX_SAFE_INTEGER,
}) {
  const bad = !(decimal ? Number.isFinite(value) : Number.isSafeInteger(value)) || value < min || value > max
  return (
    <label>
      {label}
      <input
        type="number"
        placeholder="请输入"
        min={min}
        step={decimal ? 'any' : 1}
        onBlur={onBlur}
        max={max}
        required
        value={value ?? ''}
        onChange={(e) =>
          onChange(e.target.value === '' ? null : e.target.valueAsNumber)
        }
      />
      {bad && (
        <span className="error">
          请填写{max === 100 ? `${min}–100 的${decimal ? '数字' : '整数'}` : '非负整数分钟'}
        </span>
      )}
    </label>
  )
}

import React, { useMemo, useState } from 'react';
import {
  Archive,
  AlertTriangle,
  CalendarClock,
  Check,
  Circle,
  Clock3,
  Filter,
  Repeat,
  ListTodo,
  PencilLine,
  Plus,
  RotateCcw,
  Search,
  ArrowUpDown,
  Trash2,
} from 'lucide-react';

const statusOptions = [
  { value: 'daily', label: '每日任务', tone: 'amber' },
  { value: 'planned', label: '计划中', tone: 'ink' },
  { value: 'active', label: '进行中', tone: 'blue' },
  { value: 'done', label: '已完成', tone: 'green' },
  { value: 'archived', label: '已归档', tone: 'muted' },
];

const formStatusOptions = statusOptions.filter((status) => status.value === 'planned' || status.value === 'active');
const activeStatusValues = ['daily', 'planned', 'active'];

const priorityOptions = [
  { value: 'low', label: '低', level: 1 },
  { value: 'medium', label: '中', level: 2 },
  { value: 'high', label: '高', level: 3 },
  { value: 'urgent', label: '紧急', level: 4 },
];

const starterTodos = [
  {
    id: crypto.randomUUID(),
    title: '整理本周个人计划',
    note: '把杂项收进明确的时间段。',
    start: '09:00',
    end: '',
    priority: 'low',
    status: 'daily',
    isDaily: true,
  },
  {
    id: crypto.randomUUID(),
    title: '写 30 分钟阅读笔记',
    note: '只保留三条真正有用的摘记。',
    start: '',
    end: '2026-04-25T20:30',
    priority: 'medium',
    status: 'planned',
    isDaily: false,
  },
  {
    id: crypto.randomUUID(),
    title: '确认下周预约清单',
    note: '先列好要确认的时间与资料。',
    start: '',
    end: '2026-04-26T15:00',
    priority: 'low',
    status: 'planned',
    isDaily: false,
  },
  {
    id: crypto.randomUUID(),
    title: '归档四月票据',
    note: '完成后放入个人资料夹。',
    start: '2026-04-24T19:00',
    end: '2026-04-24T19:40',
    priority: 'medium',
    status: 'done',
    isDaily: false,
  },
];

const emptyForm = {
  title: '',
  note: '',
  start: '',
  end: '',
  priority: 'medium',
  status: 'planned',
  isDaily: false,
};

const sortOptions = [
  { value: 'priority', label: '优先度优先' },
  { value: 'startAsc', label: '开始时间由近到远' },
  { value: 'startDesc', label: '开始时间由远到近' },
  { value: 'ddlAsc', label: 'DDL 由近到远' },
  { value: 'ddlDesc', label: 'DDL 由远到近' },
];

const hour = 60 * 60 * 1000;
const day = 24 * hour;

function getNowLocalInputValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function getTimeValue(value, fallback = Number.MAX_SAFE_INTEGER) {
  if (!value) return fallback;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? fallback : time;
}

function toTwoDigit(value) {
  return String(value).padStart(2, '0');
}

function getDailyStartValue(value) {
  if (!value) return '09:00';
  if (/^\d{2}:\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '09:00';
  return `${toTwoDigit(date.getHours())}:${toTwoDigit(date.getMinutes())}`;
}

function getTodayDailyStartMs(value) {
  const [hours, minutes] = getDailyStartValue(value).split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.getTime();
}

function getComparableTime(todo, field, fallback = Number.MAX_SAFE_INTEGER) {
  if (todo.isDaily && field === 'start') return getTodayDailyStartMs(todo.start);
  return getTimeValue(todo[field], fallback);
}

function formatDailyTime(value) {
  return `每天 ${getDailyStartValue(value)}`;
}

function normalizeTodo(todo) {
  const status = todo.status === 'waiting' ? 'planned' : todo.status;
  if (todo.isDaily) {
    return {
      ...todo,
      status: 'daily',
      priority: 'low',
      start: getDailyStartValue(todo.start),
      end: '',
      isDaily: true,
    };
  }
  if (status === 'planned') {
    return { ...todo, status, start: '', isDaily: false };
  }
  return { ...todo, status, start: todo.start ?? '', isDaily: false };
}

function loadInitialTodos() {
  try {
    const stored = localStorage.getItem('handbook.todos');
    return stored ? JSON.parse(stored).map(normalizeTodo) : starterTodos.map(normalizeTodo);
  } catch {
    return starterTodos.map(normalizeTodo);
  }
}

function formatDate(value) {
  if (!value) return '未设置';
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value));
}

function formatTick(value) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  }).format(new Date(value));
}

function getOption(options, value) {
  return options.find((option) => option.value === value) ?? options[0];
}

function getDueStatus(todo) {
  if (todo.isDaily || !todo.end || todo.status === 'done' || todo.status === 'archived') return null;
  const diff = getTimeValue(todo.end) - Date.now();
  if (diff < 0) return { type: 'overdue', label: '已逾期' };
  if (diff <= 2 * hour) return { type: 'soon', label: '2小时内到期' };
  return null;
}

function getDailyReminder(todo) {
  if (!todo.isDaily || todo.status === 'archived') return null;
  const diff = getTodayDailyStartMs(todo.start) - Date.now();
  if (diff >= 0 && diff <= 10 * 60 * 1000) {
    return { type: 'daily-soon', label: '10分钟内开始' };
  }
  return null;
}

function getTaskNotice(todo) {
  return todo.isDaily ? getDailyReminder(todo) : getDueStatus(todo);
}

function isActiveTodo(todo) {
  return activeStatusValues.includes(todo.status);
}

function getComparableTodos(todos, filter, priorityFilter, query) {
  return todos
    .filter((todo) => (filter === 'all' ? isActiveTodo(todo) : todo.status === filter))
    .filter((todo) => priorityFilter === 'all' || todo.priority === priorityFilter)
    .filter((todo) => {
      const searchText = `${todo.title} ${todo.note}`.toLowerCase();
      return searchText.includes(query.trim().toLowerCase());
    });
}

function sortTodos(todos, sortBy) {
  return [...todos].sort((a, b) => {
    if (a.isDaily !== b.isDaily) return a.isDaily ? -1 : 1;
    if (sortBy === 'startAsc') return getComparableTime(a, 'start') - getComparableTime(b, 'start');
    if (sortBy === 'startDesc') return getComparableTime(b, 'start', 0) - getComparableTime(a, 'start', 0);
    if (sortBy === 'ddlAsc') return getTimeValue(a.end) - getTimeValue(b.end);
    if (sortBy === 'ddlDesc') return getTimeValue(b.end, 0) - getTimeValue(a.end, 0);

    const priorityGap =
      getOption(priorityOptions, b.priority).level - getOption(priorityOptions, a.priority).level;
    if (priorityGap !== 0) return priorityGap;
    return getTimeValue(a.end || a.start) - getTimeValue(b.end || b.start);
  });
}

function getGanttData(todos) {
  const rows = todos
    .filter((todo) => todo.isDaily || todo.start || todo.end)
    .map((todo) => {
      if (todo.isDaily) {
        const start = getTodayDailyStartMs(todo.start);
        return {
          ...todo,
          startMs: start,
          endMs: start + 40 * 60 * 1000,
          isEstimated: false,
          isDailyWindow: true,
        };
      }
      const end = getTimeValue(todo.end, getTimeValue(todo.start, Date.now()) + hour);
      const start = getTimeValue(todo.start, end - hour);
      return {
        ...todo,
        startMs: Math.min(start, end),
        endMs: Math.max(start + 30 * 60 * 1000, end),
        isEstimated: !todo.start,
      };
    });

  if (rows.length === 0) {
    return { rows, min: Date.now(), max: Date.now() + day, ticks: [] };
  }

  const min = Math.min(...rows.map((row) => row.startMs)) - 2 * hour;
  const max = Math.max(...rows.map((row) => row.endMs)) + 2 * hour;
  const span = Math.max(max - min, hour);
  const tickCount = 5;
  const ticks = Array.from({ length: tickCount }, (_, index) => min + (span * index) / (tickCount - 1));
  return { rows, min, max, ticks };
}

export default function App() {
  const [todos, setTodos] = useState(loadInitialTodos);
  const [form, setForm] = useState(emptyForm);
  const [view, setView] = useState('tasks');
  const [filter, setFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('priority');
  const [sentPulse, setSentPulse] = useState(false);

  const visibleTodos = useMemo(() => {
    return sortTodos(getComparableTodos(todos, filter, priorityFilter, query), sortBy);
  }, [todos, filter, priorityFilter, query, sortBy]);

  const stats = useMemo(() => {
    return statusOptions.map((status) => ({
      ...status,
      count: todos.filter((todo) => todo.status === status.value).length,
    }));
  }, [todos]);

  const openCount = useMemo(() => todos.filter(isActiveTodo).length, [todos]);

  const priorityStats = useMemo(() => {
    const statusScoped = todos.filter((todo) => (filter === 'all' ? isActiveTodo(todo) : todo.status === filter));
    return priorityOptions.map((priority) => ({
      ...priority,
      count: statusScoped.filter((todo) => todo.priority === priority.value).length,
    }));
  }, [todos, filter]);

  const gantt = useMemo(() => getGanttData(visibleTodos), [visibleTodos]);

  function persist(nextTodos) {
    setTodos(nextTodos);
    localStorage.setItem('handbook.todos', JSON.stringify(nextTodos));
  }

  function updateForm(field, value) {
    setForm((current) => {
      if (field === 'isDaily') {
        return value
          ? { ...current, isDaily: true, status: 'daily', priority: 'low', end: '', start: getDailyStartValue(current.start) }
          : { ...current, isDaily: false, status: 'planned', priority: 'medium', start: '', end: current.end };
      }
      if (current.isDaily && (field === 'priority' || field === 'status' || field === 'end')) {
        return current;
      }
      return { ...current, [field]: value };
    });
  }

  function addTodo(event) {
    event.preventDefault();
    if (!form.title.trim()) return;

    const dailyTodo = form.isDaily;
    const nextTodo = normalizeTodo({
      ...form,
      id: crypto.randomUUID(),
      title: form.title.trim(),
      note: form.note.trim(),
      start: dailyTodo ? getDailyStartValue(form.start) : form.status === 'active' ? getNowLocalInputValue() : '',
      end: dailyTodo ? '' : form.end,
      priority: dailyTodo ? 'low' : form.priority,
      status: dailyTodo ? 'daily' : form.status,
    });

    persist([nextTodo, ...todos]);
    setForm(emptyForm);
    setSentPulse(true);
    window.setTimeout(() => setSentPulse(false), 700);
  }

  function updateTodo(id, patch) {
    persist(
      todos.map((todo) => {
        if (todo.id !== id) return todo;
        const next = { ...todo, ...patch };
        if (patch.status === 'archived') {
          next.isDaily = false;
          next.status = 'archived';
          return next;
        }
        if (patch.isDaily === true) {
          next.isDaily = true;
          next.status = 'daily';
          next.priority = 'low';
          next.end = '';
          next.start = getDailyStartValue(next.start);
          return next;
        }
        if (todo.isDaily && patch.isDaily !== false) {
          next.status = 'daily';
          next.priority = 'low';
          next.end = '';
          next.start = getDailyStartValue(next.start);
          return next;
        }
        if (patch.isDaily === false) {
          next.isDaily = false;
          next.status = 'planned';
          next.priority = 'medium';
          next.start = '';
        }
        if (patch.status === 'active' && !todo.start) {
          next.start = getNowLocalInputValue();
        }
        if (patch.status === 'planned') {
          next.start = '';
        }
        return next;
      }),
    );
  }

  function removeTodo(id) {
    persist(todos.filter((todo) => todo.id !== id));
  }

  function resetDemo() {
    persist(starterTodos);
    setQuery('');
    setFilter('all');
    setPriorityFilter('all');
    setSortBy('priority');
  }

  const controls = (
    <>
      <div className="search-line">
        <Search aria-hidden="true" />
        <label htmlFor="search">搜索任务</label>
        <input
          id="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="输入关键词"
        />
      </div>

      <div className="filters" aria-label="状态筛选">
        <button
          className={filter === 'all' ? 'filter active' : 'filter'}
          type="button"
          onClick={() => setFilter('all')}
        >
          <Filter aria-hidden="true" />
          全部
          <span>{openCount}</span>
        </button>
        {stats.map((status) => (
          <button
            className={filter === status.value ? `filter ${status.tone} active` : `filter ${status.tone}`}
            key={status.value}
            type="button"
            onClick={() => setFilter(status.value)}
          >
            {status.label}
            <span>{status.count}</span>
          </button>
        ))}
      </div>

      <div className="filters priority-filters" aria-label="优先度筛选">
        <button
          className={priorityFilter === 'all' ? 'filter active' : 'filter'}
          type="button"
          onClick={() => setPriorityFilter('all')}
        >
          优先度
          <span>{visibleTodos.length}</span>
        </button>
        {priorityStats.map((priority) => (
          <button
            className={priorityFilter === priority.value ? 'filter active' : 'filter'}
            key={priority.value}
            type="button"
            onClick={() => setPriorityFilter(priority.value)}
          >
            {priority.label}
            <span>{priority.count}</span>
          </button>
        ))}
      </div>

      <div className="sort-line">
        <ArrowUpDown aria-hidden="true" />
        <label htmlFor="sort">排序</label>
        <select id="sort" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
          {sortOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </>
  );

  return (
    <main className="page-shell">
      <section className="hero-strip" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">Personal notebook</p>
          <h1 id="page-title">手帐 Todo</h1>
          <p className="intro">
            把小任务、DDL 和优先度写成一页轻松的手帐，开始做时再留下真正的开始时间。
          </p>
        </div>
        <div className="hero-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </section>

      <nav className="page-tabs" aria-label="页面切换">
        <button className={view === 'tasks' ? 'tab-button active' : 'tab-button'} type="button" onClick={() => setView('tasks')}>
          任务页
        </button>
        <button className={view === 'schedule' ? 'tab-button active' : 'tab-button'} type="button" onClick={() => setView('schedule')}>
          排期甘特图
        </button>
      </nav>

      {view === 'tasks' ? (
      <section className={sentPulse ? 'workspace send-pulse' : 'workspace'} aria-label="todo 工作区">
        <form className="todo-form paper-note" onSubmit={addTodo}>
          <div className="section-title">
            <PencilLine aria-hidden="true" />
            <h2>新任务</h2>
          </div>

          <label className="field">
            <span>任务名称</span>
            <input
              value={form.title}
              onChange={(event) => updateForm('title', event.target.value)}
              placeholder="例如：整理读书笔记"
              required
            />
          </label>

          <label className="field">
            <span>备注</span>
            <textarea
              value={form.note}
              onChange={(event) => updateForm('note', event.target.value)}
              placeholder="写一点执行线索，避免稍后忘记。"
              rows="3"
            />
          </label>

          <div className="time-grid">
            <label className="field">
            <span>{form.isDaily ? '每日开始时间' : 'DDL / 结束时间'}</span>
            {form.isDaily ? (
              <input
                type="time"
                value={getDailyStartValue(form.start)}
                onChange={(event) => updateForm('start', event.target.value)}
              />
            ) : (
              <input
                type="datetime-local"
                value={form.end}
                onChange={(event) => updateForm('end', event.target.value)}
              />
            )}
          </label>
        </div>

          <div className="choice-row" aria-label="优先度">
            <span className="choice-label">优先度</span>
            {form.isDaily ? (
              <span className="fixed-note">每日任务固定为低优先度</span>
            ) : (
              priorityOptions.map((priority) => (
                <button
                  className={form.priority === priority.value ? 'chip active' : 'chip'}
                  key={priority.value}
                  type="button"
                  onClick={() => updateForm('priority', priority.value)}
                >
                  {priority.label}
                </button>
              ))
            )}
          </div>

          <label className="field">
            <span>状态</span>
            {form.isDaily ? (
              <span className="fixed-note fixed-field">每日任务：自动固定，不参与逾期</span>
            ) : (
              <select value={form.status} onChange={(event) => updateForm('status', event.target.value)}>
                {formStatusOptions.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            )}
          </label>

          <label className="daily-check">
            <input
              type="checkbox"
              checked={form.isDaily}
              onChange={(event) => updateForm('isDaily', event.target.checked)}
            />
            <span>
              <Repeat aria-hidden="true" />
              每天都有
            </span>
          </label>

          <button className="primary-action" type="submit">
            <Plus aria-hidden="true" />
            添加到今日手帐
          </button>
        </form>

        <section className="task-board">
          <div className="toolbar">
            <div className="section-title">
              <ListTodo aria-hidden="true" />
              <h2>任务页</h2>
            </div>
            <button className="text-action" type="button" onClick={resetDemo}>
              <RotateCcw aria-hidden="true" />
              重置示例
            </button>
          </div>

          {controls}

          <div className="todo-list" aria-live="polite">
            {visibleTodos.length === 0 ? (
              <div className="empty-state">
                <Circle aria-hidden="true" />
                <p>这一页暂时没有匹配的任务。</p>
              </div>
            ) : (
              visibleTodos.map((todo) => (
                <TodoItem key={todo.id} todo={todo} onUpdate={updateTodo} onRemove={removeTodo} />
              ))
            )}
          </div>
        </section>
      </section>
      ) : (
        <section className="schedule-page task-board" aria-label="任务排期甘特图">
          <div className="toolbar">
            <div className="section-title">
              <CalendarClock aria-hidden="true" />
              <h2>排期甘特图</h2>
            </div>
            <button className="text-action" type="button" onClick={resetDemo}>
              <RotateCcw aria-hidden="true" />
              重置示例
            </button>
          </div>

          {controls}
          <GanttChart gantt={gantt} />
        </section>
      )}
    </main>
  );
}

function GanttChart({ gantt }) {
  const span = Math.max(gantt.max - gantt.min, hour);

  if (gantt.rows.length === 0) {
    return (
      <div className="empty-state gantt-empty">
        <Circle aria-hidden="true" />
        <p>当前筛选下没有带时间的任务。</p>
      </div>
    );
  }

  return (
    <div className="gantt-card" aria-label="任务排期甘特图">
      <div className="gantt-board">
        <div className="gantt-header">
          <span>任务</span>
          <div className="gantt-scale" aria-hidden="true">
            {gantt.ticks.map((tick) => (
              <span key={tick}>{formatTick(tick)}</span>
            ))}
          </div>
        </div>
      <div className="gantt-rows">
        {gantt.rows.map((todo) => {
          const status = getOption(statusOptions, todo.status);
          const priority = getOption(priorityOptions, todo.priority);
          const notice = getTaskNotice(todo);
          const left = ((todo.startMs - gantt.min) / span) * 100;
          const width = Math.max(((todo.endMs - todo.startMs) / span) * 100, 5);

          return (
            <article className={`gantt-row priority-${todo.priority} ${todo.isDaily ? 'daily-task' : ''}`} key={todo.id}>
              <div className="gantt-row-title">
                <strong>{todo.title}</strong>
                <div>
                  {todo.isDaily && (
                    <span className="daily-pill">
                      <Repeat aria-hidden="true" />
                      每天
                    </span>
                  )}
                  <span className={`status-tag ${status.tone}`}>{status.label}</span>
                  {notice && (
                    <span className={`due-pill ${notice.type}`}>
                      <AlertTriangle aria-hidden="true" />
                      {notice.label}
                    </span>
                  )}
                </div>
              </div>
              <div className="gantt-track">
                <span
                  className={`gantt-bar priority-${todo.priority}`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                >
                  {todo.isDaily ? formatDailyTime(todo.start) : priority.label}
                </span>
                {!todo.isDaily && (
                  <span className="gantt-ddl" style={{ left: `${((todo.endMs - gantt.min) / span) * 100}%` }} />
                )}
              </div>
              <div className="gantt-row-meta">
                <span>{todo.isDaily ? formatDailyTime(todo.start) : todo.isEstimated ? '未开始' : `开始 ${formatDate(todo.start)}`}</span>
                {!todo.isDaily && <span>DDL {formatDate(todo.end)}</span>}
              </div>
            </article>
          );
        })}
      </div>
      </div>
    </div>
  );
}

function TodoItem({ todo, onUpdate, onRemove }) {
  const priority = getOption(priorityOptions, todo.priority);
  const status = getOption(statusOptions, todo.status);
  const isDone = todo.status === 'done';
  const notice = getTaskNotice(todo);
  const [isEditingDdl, setIsEditingDdl] = useState(false);

  return (
    <article className={`todo-item priority-${todo.priority} ${todo.isDaily ? 'daily-task' : ''} ${notice ? `due-${notice.type}` : ''}`}>
      {todo.isDaily ? (
        <span className="done-toggle daily-lock" aria-hidden="true" />
      ) : (
        <button
          className={isDone ? 'done-toggle checked' : 'done-toggle'}
          type="button"
          onClick={() => onUpdate(todo.id, { status: isDone ? 'active' : 'done' })}
          aria-label={isDone ? '标记为未完成' : '标记为已完成'}
        >
          {isDone ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}
        </button>
      )}

      <div className="task-content">
        <div className="task-head">
          <h3>{todo.title}</h3>
          <div className="task-badges">
            {notice && (
              <span className={`due-pill ${notice.type}`}>
                <AlertTriangle aria-hidden="true" />
                {notice.label}
              </span>
            )}
            <span className={`status-tag ${status.tone}`}>{status.label}</span>
          </div>
        </div>
        {todo.note && <p>{todo.note}</p>}

        <dl className="task-meta">
          <div>
            <dt>
              <Clock3 aria-hidden="true" />
              {todo.isDaily ? '每日开始' : '开始'}
            </dt>
            <dd>
              {todo.isDaily ? (
                <input
                  className="inline-date-input daily-start-input"
                  type="time"
                  value={getDailyStartValue(todo.start)}
                  onChange={(event) => onUpdate(todo.id, { start: event.target.value })}
                  aria-label={`${todo.title} 每日开始时间`}
                />
              ) : (
                formatDate(todo.start)
              )}
            </dd>
          </div>
          {!todo.isDaily && (
            <div>
              <dt>
                <CalendarClock aria-hidden="true" />
                DDL
              </dt>
              <dd>
                {isEditingDdl ? (
                <input
                  className="inline-date-input"
                  type="datetime-local"
                  value={todo.end || ''}
                  onChange={(event) => onUpdate(todo.id, { end: event.target.value })}
                  onBlur={() => setIsEditingDdl(false)}
                  aria-label={`${todo.title} DDL`}
                />
              ) : (
                <button className="inline-ddl-button" type="button" onClick={() => setIsEditingDdl(true)}>
                  {formatDate(todo.end)}
                </button>
                )}
              </dd>
            </div>
          )}
          <div>
            <dt>优先度</dt>
            <dd>{priority.label}</dd>
          </div>
        </dl>

        <div className="task-actions">
          {!todo.isDaily && (
            <label>
              <span>状态</span>
              {isActiveTodo(todo) ? (
              <select value={todo.status} onChange={(event) => onUpdate(todo.id, { status: event.target.value })}>
                {formStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              ) : (
                <span className="readonly-status">{status.label}</span>
              )}
            </label>
          )}
          {!todo.isDaily && (
            <label>
              <span>优先度</span>
              <select
                value={todo.priority}
                onChange={(event) => onUpdate(todo.id, { priority: event.target.value })}
              >
                {priorityOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            className={todo.isDaily ? 'icon-action daily-toggle active' : 'icon-action daily-toggle'}
            type="button"
            onClick={() => onUpdate(todo.id, { isDaily: !todo.isDaily })}
          >
            <Repeat aria-hidden="true" />
            <span>每天</span>
          </button>
          <button className="icon-action" type="button" onClick={() => onUpdate(todo.id, { status: 'archived', isDaily: false })}>
            <Archive aria-hidden="true" />
            <span>归档</span>
          </button>
          <button className="icon-action danger" type="button" onClick={() => onRemove(todo.id)}>
            <Trash2 aria-hidden="true" />
            <span>删除</span>
          </button>
        </div>
      </div>
    </article>
  );
}

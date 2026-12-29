"use client";

import { useEffect, useMemo, useState } from "react";

type Repeat = "不重复" | "每天" | "每周" | "每月";
type Attachment = { id: string; kind: "file" | "link"; name: string; url: string; size?: number; type?: string };
type Task = {
  id: number;
  title: string;
  project: string;
  special: string;
  dueDate: string;
  priority: "高" | "中" | "低";
  repeat: Repeat;
  done: boolean;
  minutesToday: number;
  timeLog: Record<string, number>;
  attachments: Attachment[];
};
type Idea = { id: number; title: string; body: string; time: string };
type WorkspaceState = { version: 2; tasks: Task[]; ideas: Idea[]; projects: string[]; specials: Record<string, string[]> };

const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const normalizeLogDate = (value: string) => /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : value;
const todayKey = () => dateKey(new Date());
const shiftDate = (days: number) => { const date = new Date(); date.setDate(date.getDate() + days); return dateKey(date); };
const formatDate = (value: string) => value === todayKey() ? "今天" : value === shiftDate(1) ? "明天" : new Intl.DateTimeFormat("zh-CN", { month: "short", day: "numeric" }).format(new Date(`${value}T12:00:00`));
const seededLog = (minutes: number, offsets: number[]) => Object.fromEntries(offsets.map((offset, index) => { const date = new Date(); date.setDate(date.getDate() + offset); return [dateKey(date), index === 0 ? minutes : Math.max(15, Math.round(minutes / (offsets.length + 1)))]; }));
const defaultProjects = ["工作 - 安全", "工作 - 易用性", "工作 - 其他", "个人 - wcard", "个人 - okta", "个人 - 其他"];
const projectColors = ["coral", "violet", "green", "blue", "amber", "rose"];
const navItems = [["today", "今天", "◷"], ["upcoming", "接下来", "▱"], ["ideas", "想法库", "✦"], ["bulk", "批量编辑", "☷"]];
const formatMinutes = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)}小时${minutes % 60 ? ` ${minutes % 60}分` : ""}` : `${minutes}分钟`;
const weatherText = (code: number) => code === 0 ? "晴" : code <= 3 ? "晴间多云" : code <= 48 ? "雾" : code <= 67 ? "小雨" : code <= 77 ? "雨夹雪" : code <= 82 ? "阵雨" : "雷雨";

const initialTasks: Task[] = [
  { id: 1, title: "整理 Q4 用户访谈记录", project: "工作 - 易用性", special: "待命名专项", dueDate: todayKey(), priority: "高", repeat: "每周", done: false, minutesToday: 75, timeLog: seededLog(75, [0, -2, -5, -8, -12]), attachments: [] },
  { id: 2, title: "给设计师同步首页反馈", project: "工作 - 其他", special: "待命名专项", dueDate: todayKey(), priority: "中", repeat: "不重复", done: false, minutesToday: 35, timeLog: seededLog(35, [0, -4, -9]), attachments: [] },
  { id: 3, title: "更新个人作品集案例", project: "个人 - wcard", special: "待命名专项", dueDate: shiftDate(1), priority: "中", repeat: "每月", done: false, minutesToday: 20, timeLog: seededLog(20, [-1, -7, -14, -20]), attachments: [] },
  { id: 4, title: "预约下周的牙医", project: "个人 - 其他", special: "待命名专项", dueDate: shiftDate(3), priority: "低", repeat: "不重复", done: false, minutesToday: 0, timeLog: seededLog(15, [-17]), attachments: [] },
  { id: 5, title: "读完《设计中的设计》第三章", project: "个人 - 其他", special: "待命名专项", dueDate: todayKey(), priority: "低", repeat: "每天", done: true, minutesToday: 45, timeLog: seededLog(45, [0, -1, -3, -6, -10, -13]), attachments: [] },
];
const initialIdeas: Idea[] = [
  { id: 1, title: "做一个“每周回顾”模板", body: "把本周完成、卡住、下周重点放到同一个地方。", time: "12 分钟前" },
  { id: 2, title: "播客选题：注意力的成本", body: "从手机通知、会议和深度工作的切换谈起。", time: "昨天" },
];

function migrateSaved(saved: string | null): WorkspaceState {
  if (!saved) return { version: 2, tasks: initialTasks, ideas: initialIdeas, projects: defaultProjects, specials: Object.fromEntries(defaultProjects.map((project) => [project, ["待命名专项"]])) };
  try {
    const parsed = JSON.parse(saved) as { version?: number; tasks?: Array<Task & { due?: string }>; ideas?: Idea[]; projects?: string[]; specials?: Record<string, string[]> };
    if (parsed.version === 2 && parsed.tasks && parsed.projects && parsed.specials) return { ...parsed, tasks: parsed.tasks.map((task) => ({ ...task, attachments: task.attachments || [] })) } as WorkspaceState;
    const legacyProjectMap: Record<string, string> = { "品牌升级": "工作 - 其他", "产品研究": "工作 - 易用性", "个人成长": "个人 - wcard", "生活": "个人 - 其他", "输入": "个人 - 其他" };
    const tasks = (parsed.tasks || []).map((task) => ({ id: task.id, title: task.title, project: legacyProjectMap[task.project] || "工作 - 其他", special: "待命名专项", dueDate: task.dueDate || (task.due === "明天" ? shiftDate(1) : task.due === "今天" ? todayKey() : shiftDate(3)), priority: task.priority || "中", repeat: task.repeat || "不重复", done: task.done, minutesToday: task.minutesToday || 0, timeLog: task.timeLog || {}, attachments: task.attachments || [] }));
    return { version: 2, tasks: tasks.length ? tasks : initialTasks, ideas: parsed.ideas || initialIdeas, projects: defaultProjects, specials: Object.fromEntries(defaultProjects.map((project) => [project, ["待命名专项"]])) };
  } catch { return { version: 2, tasks: initialTasks, ideas: initialIdeas, projects: defaultProjects, specials: Object.fromEntries(defaultProjects.map((project) => [project, ["待命名专项"]])) }; }
}

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [ideas, setIdeas] = useState<Idea[]>(initialIdeas);
  const [projects, setProjects] = useState<string[]>(defaultProjects);
  const [specials, setSpecials] = useState<Record<string, string[]>>(Object.fromEntries(defaultProjects.map((project) => [project, ["待命名专项"]])));
  const [activeNav, setActiveNav] = useState("today");
  const [activeProject, setActiveProject] = useState("全部项目");
  const [activeSpecial, setActiveSpecial] = useState("全部专项");
  const [taskFilter, setTaskFilter] = useState("全部");
  const [newTask, setNewTask] = useState("");
  const [newTaskProject, setNewTaskProject] = useState(defaultProjects[0]);
  const [newTaskSpecial, setNewTaskSpecial] = useState("待命名专项");
  const [newTaskDueDate, setNewTaskDueDate] = useState(todayKey());
  const [newTaskRepeat, setNewTaskRepeat] = useState<Repeat>("不重复");
  const [newTaskMinutes, setNewTaskMinutes] = useState("0");
  const [historyLogDate, setHistoryLogDate] = useState(shiftDate(-1));
  const [historyLogMinutes, setHistoryLogMinutes] = useState("0");
  const [newTaskLink, setNewTaskLink] = useState("");
  const [newTaskFile, setNewTaskFile] = useState<File | null>(null);
  const [newTaskAttachments, setNewTaskAttachments] = useState<Attachment[]>([]);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [taskError, setTaskError] = useState("");
  const [taskSaving, setTaskSaving] = useState(false);
  const [newIdea, setNewIdea] = useState("");
  const [showTaskInput, setShowTaskInput] = useState(false);
  const [bulkEditing, setBulkEditing] = useState(false);
  const [bulkDrafts, setBulkDrafts] = useState<Task[]>([]);
  const [bulkError, setBulkError] = useState("");
  const [showIdeaInput, setShowIdeaInput] = useState(false);
  const [showProjectInput, setShowProjectInput] = useState(false);
  const [newProject, setNewProject] = useState("");
  const [editingProject, setEditingProject] = useState<string | null>(null);
  const [projectDraft, setProjectDraft] = useState("");
  const [editingSpecial, setEditingSpecial] = useState<{ project: string; special: string } | null>(null);
  const [specialDraft, setSpecialDraft] = useState("");
  const [addingSpecialProject, setAddingSpecialProject] = useState<string | null>(null);
  const [newSpecial, setNewSpecial] = useState("");
  const [weather, setWeather] = useState({ temperature: "--", summary: "广州 · 获取中" });
  const [hydrated, setHydrated] = useState(false);
  const [authStatus, setAuthStatus] = useState<"loading" | "signed-out" | "signed-in">("loading");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const applyWorkspace = (data: WorkspaceState) => {
    setTasks((data.tasks || []).map((task) => ({ ...task, attachments: task.attachments || [] })));
    setIdeas(data.ideas || []);
    setProjects(data.projects || defaultProjects);
    setSpecials(data.specials || Object.fromEntries(defaultProjects.map((project) => [project, ["待命名专项"]])));
  };

  async function loadWorkspace(options: { initializeIfEmpty?: boolean } = {}) {
    const response = await fetch("/api/workbench", { cache: "no-store" });
    if (response.status === 401) { setAuthStatus("signed-out"); return false; }
    if (!response.ok) throw new Error("云端数据服务不可用");
    const result = await response.json() as { state?: WorkspaceState | null };
    if (result.state) {
      applyWorkspace(result.state);
    } else if (options.initializeIfEmpty) {
      // 数据库是唯一事实来源；只有数据库确实为空时才写入初始数据。
      const data = migrateSaved(null);
      applyWorkspace(data);
      const saveResponse = await fetch("/api/workbench", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      if (!saveResponse.ok) throw new Error("初始工作台数据保存失败");
    } else {
      throw new Error("云端工作台数据为空");
    }
    setHydrated(true);
    setAuthStatus("signed-in");
    return true;
  }

  useEffect(() => {
    loadWorkspace({ initializeIfEmpty: true }).catch((error) => { setLoginError(error instanceof Error ? error.message : "云端数据服务不可用"); setAuthStatus("signed-out"); });
  }, []);
  useEffect(() => {
    if (!hydrated || authStatus !== "signed-in") return;
    const payload: WorkspaceState = { version: 2, tasks, ideas, projects, specials };
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/workbench", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        if (!response.ok) throw new Error("云端保存失败");
      } catch (error) {
        console.error(error instanceof Error ? error.message : "云端保存失败");
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [hydrated, authStatus, tasks, ideas, projects, specials]);
  useEffect(() => {
    if (!hydrated || authStatus !== "signed-in") return;
    // 页面重新获得焦点时同步一次，覆盖 Agent/API 在其他设备或后台写入的变化。
    const refresh = () => { if (document.visibilityState === "visible") loadWorkspace().catch(() => undefined); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(() => loadWorkspace().catch(() => undefined), 30000);
    return () => { window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); window.clearInterval(timer); };
  }, [hydrated, authStatus]);
  useEffect(() => { const controller = new AbortController(); fetch("https://api.open-meteo.com/v1/forecast?latitude=23.1291&longitude=113.2644&current=temperature_2m,weather_code&timezone=Asia%2FShanghai", { signal: controller.signal }).then((response) => response.json()).then((data) => setWeather({ temperature: `${Math.round(data.current.temperature_2m)}°`, summary: `广州 · ${weatherText(data.current.weather_code)}` })).catch(() => setWeather({ temperature: "--", summary: "广州 · 暂不可用" })); return () => controller.abort(); }, []);

  const projectNames = useMemo(() => Array.from(new Set([...projects, ...tasks.map((task) => task.project)])), [projects, tasks]);
  const availableSpecials = specials[newTaskProject] || ["待命名专项"];
  const visibleTasks = useMemo(() => {
    let result = tasks;
    if (activeProject !== "全部项目") result = result.filter((task) => task.project === activeProject);
    if (activeSpecial !== "全部专项") result = result.filter((task) => task.special === activeSpecial);
    if (activeNav === "today") result = result.filter((task) => task.dueDate <= todayKey());
    if (activeNav === "upcoming") result = result.filter((task) => !task.done && task.dueDate > todayKey());
    if (taskFilter === "进行中") result = result.filter((task) => !task.done);
    if (taskFilter === "已完成") result = result.filter((task) => task.done);
    return result;
  }, [activeNav, activeProject, activeSpecial, taskFilter, tasks]);
  const groupedTasks = useMemo(() => projectNames.map((project) => ({ project, specials: (specials[project] || ["待命名专项"]).map((special) => ({ special, tasks: visibleTasks.filter((task) => task.project === project && task.special === special) })).filter((group) => group.tasks.length) })).filter((group) => group.specials.length), [projectNames, specials, visibleTasks]);
  const completed = tasks.filter((task) => task.done).length;
  const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const currentDay = todayKey();
  const taskMinutesToday = (task: Task) => task.timeLog?.[currentDay] || 0;
  const todayMinutes = tasks.reduce((total, task) => total + taskMinutesToday(task), 0);
  const topTodayTasks = [...tasks].filter((task) => taskMinutesToday(task) > 0).sort((a, b) => taskMinutesToday(b) - taskMinutesToday(a)).slice(0, 5);
  const currentDate = new Date();
  const currentMonthPrefix = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`;
  const minutesThisMonth = (task: Task) => Object.entries(task.timeLog || {}).filter(([key]) => normalizeLogDate(key).startsWith(currentMonthPrefix)).reduce((sum, [, minutes]) => sum + minutes, 0);
  const monthMinutes = tasks.reduce((total, task) => total + minutesThisMonth(task), 0);
  const projectTime = projectNames.map((project) => ({ project, today: tasks.filter((task) => task.project === project).reduce((sum, task) => sum + taskMinutesToday(task), 0), month: tasks.filter((task) => task.project === project).reduce((sum, task) => sum + minutesThisMonth(task), 0) }));
  const dailyMinutes = tasks.reduce<Record<string, number>>((days, task) => { Object.entries(task.timeLog || {}).forEach(([key, minutes]) => { const day = normalizeLogDate(key); days[day] = (days[day] || 0) + minutes; }); return days; }, {});
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOffset = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
  const heatmapDays = Array.from({ length: firstDayOffset + daysInMonth }, (_, index) => index < firstDayOffset ? null : dateKey(new Date(currentDate.getFullYear(), currentDate.getMonth(), index - firstDayOffset + 1)));
  const maxDailyMinutes = Math.max(1, ...Object.entries(dailyMinutes).filter(([key]) => key.startsWith(currentMonthPrefix)).map(([, minutes]) => minutes));
  const dateLabel = new Intl.DateTimeFormat("zh-CN", { weekday: "long", month: "long", day: "numeric" }).format(new Date());

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault(); setLoginError("");
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: loginEmail, password: loginPassword }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) { setLoginError(result.error || "登录失败"); return; }
    await loadWorkspace({ initializeIfEmpty: true });
  }

  async function uploadAttachment(file: File): Promise<Attachment> {
    const form = new FormData();
    form.append("file", file);
    const response = await fetch("/api/workbench/files", { method: "POST", body: form });
    const result = await response.json() as { attachment?: Attachment; error?: string };
    if (!response.ok || !result.attachment) throw new Error(result.error || "文件上传失败");
    return result.attachment;
  }
  async function addTask(event?: React.FormEvent) {
    event?.preventDefault(); if (!newTask.trim() || taskSaving) return;
    setTaskError(""); setTaskSaving(true);
    try {
      if (editingTaskId !== null && historyLogDate > todayKey() && Number(historyLogMinutes) > 0) { setTaskError("历史投入日期不能晚于今天"); return; }
      const attachments: Attachment[] = [...newTaskAttachments];
      if (newTaskLink.trim()) {
        try { const url = new URL(newTaskLink.trim()); if (!["http:", "https:"].includes(url.protocol)) throw new Error(); attachments.push({ id: `link-${Date.now()}`, kind: "link", name: url.hostname, url: url.toString() }); } catch { setTaskError("请输入有效的 http 或 https 链接"); return; }
      }
      if (newTaskFile) attachments.push(await uploadAttachment(newTaskFile));
      const minutes = Math.max(0, Number(newTaskMinutes) || 0);
      if (editingTaskId !== null) {
        setTasks((current) => current.map((task) => {
          if (task.id !== editingTaskId) return task;
          const timeLog = { ...(task.timeLog || {}) };
          if (minutes > 0) timeLog[todayKey()] = minutes;
          else delete timeLog[todayKey()];
          const historyMinutes = Math.max(0, Number(historyLogMinutes) || 0);
          if (historyLogDate < todayKey() && historyMinutes > 0) timeLog[historyLogDate] = (timeLog[historyLogDate] || 0) + historyMinutes;
          return { ...task, title: newTask.trim(), project: newTaskProject, special: newTaskSpecial, dueDate: newTaskDueDate, repeat: newTaskRepeat, minutesToday: minutes, timeLog, attachments };
        }));
      } else {
        const task: Task = { id: Date.now(), title: newTask.trim(), project: newTaskProject, special: newTaskSpecial, dueDate: newTaskDueDate, priority: "中", repeat: newTaskRepeat, done: false, minutesToday: minutes, timeLog: minutes ? { [todayKey()]: minutes } : {}, attachments };
        setTasks((current) => [task, ...current]);
        if (activeNav === "bulk") setBulkDrafts((current) => [task, ...current]);
      }
      setNewTask(""); setNewTaskMinutes("0"); setHistoryLogMinutes("0"); setNewTaskLink(""); setNewTaskFile(null); setNewTaskAttachments([]); setEditingTaskId(null); setShowTaskInput(false);
    } catch (error) { setTaskError(error instanceof Error ? error.message : "添加任务失败"); } finally { setTaskSaving(false); }
  }
  function openTaskDrawer() {
    const project = activeProject !== "全部项目" ? activeProject : newTaskProject;
    const special = activeSpecial !== "全部专项" && activeProject !== "全部项目" ? activeSpecial : (specials[project] || ["待命名专项"])[0];
    setNewTaskProject(project); setNewTaskSpecial(special); setNewTaskDueDate(todayKey()); setHistoryLogDate(shiftDate(-1)); setHistoryLogMinutes("0"); setNewTaskLink(""); setNewTaskFile(null); setNewTaskAttachments([]); setEditingTaskId(null); setTaskError(""); setShowTaskInput(true);
  }
  function openEditTask(task: Task) {
    setEditingTaskId(task.id); setNewTask(task.title); setNewTaskProject(task.project); setNewTaskSpecial(task.special); setNewTaskDueDate(task.dueDate); setNewTaskRepeat(task.repeat); setNewTaskMinutes(String(taskMinutesToday(task))); setHistoryLogDate(shiftDate(-1)); setHistoryLogMinutes("0"); setNewTaskLink(""); setNewTaskFile(null); setNewTaskAttachments(task.attachments || []); setTaskError(""); setShowTaskInput(true);
  }
  function removeTaskAttachment(id: string) { setNewTaskAttachments((current) => current.filter((attachment) => attachment.id !== id)); }
  function addIdea(event?: React.FormEvent) { event?.preventDefault(); if (!newIdea.trim()) return; setIdeas((current) => [{ id: Date.now(), title: newIdea.trim(), body: "刚刚捕捉的一个念头。", time: "刚刚" }, ...current]); setNewIdea(""); setShowIdeaInput(false); }
  function addProject(event?: React.FormEvent) { event?.preventDefault(); const name = newProject.trim(); if (!name || projects.includes(name)) return; setProjects((current) => [...current, name]); setSpecials((current) => ({ ...current, [name]: ["待命名专项"] })); setNewProject(""); setShowProjectInput(false); setActiveProject(name); setActiveSpecial("全部专项"); setActiveNav("project"); }
  function saveProjectEdit(event?: React.FormEvent) { event?.preventDefault(); if (!editingProject) return; const name = projectDraft.trim(); if (!name || (name !== editingProject && projects.includes(name))) return; setProjects((current) => current.map((project) => project === editingProject ? name : project)); setTasks((current) => current.map((task) => task.project === editingProject ? { ...task, project: name } : task)); setSpecials((current) => { const next = { ...current, [name]: current[editingProject] || ["待命名专项"] }; delete next[editingProject]; return next; }); if (activeProject === editingProject) setActiveProject(name); if (newTaskProject === editingProject) setNewTaskProject(name); setEditingProject(null); setProjectDraft(""); }
  function saveSpecialEdit(event?: React.FormEvent) { event?.preventDefault(); if (!editingSpecial) return; const name = specialDraft.trim(); const currentNames = specials[editingSpecial.project] || ["待命名专项"]; if (!name || (name !== editingSpecial.special && currentNames.includes(name))) return; setSpecials((current) => ({ ...current, [editingSpecial.project]: currentNames.map((special) => special === editingSpecial.special ? name : special) })); setTasks((current) => current.map((task) => task.project === editingSpecial.project && task.special === editingSpecial.special ? { ...task, special: name } : task)); if (activeProject === editingSpecial.project && activeSpecial === editingSpecial.special) setActiveSpecial(name); if (newTaskProject === editingSpecial.project && newTaskSpecial === editingSpecial.special) setNewTaskSpecial(name); setEditingSpecial(null); setSpecialDraft(""); }
  function addSpecial(event: React.FormEvent, project: string) { event.preventDefault(); const name = newSpecial.trim(); const currentNames = specials[project] || []; if (!name || currentNames.includes(name)) return; setSpecials((current) => ({ ...current, [project]: [...(current[project] || []), name] })); setNewSpecial(""); setAddingSpecialProject(null); setActiveProject(project); setActiveSpecial(name); setActiveNav("project"); }
  function selectProject(project: string) { setActiveProject(project); setActiveSpecial("全部专项"); setActiveNav("project"); }
  function toggleTask(id: number) { setTasks((current) => current.map((task) => task.id === id ? { ...task, done: !task.done } : task)); }
  function logTime(id: number) { const today = todayKey(); setTasks((current) => current.map((task) => task.id === id ? { ...task, minutesToday: (task.timeLog?.[today] || 0) + 15, timeLog: { ...(task.timeLog || {}), [today]: (task.timeLog?.[today] || 0) + 15 } } : task)); }
  function startBulkEdit(source = visibleTasks) { setBulkDrafts(source.map((task) => ({ ...task, timeLog: { ...(task.timeLog || {}) } }))); setBulkError(""); setBulkEditing(true); }
  function updateBulkDraft(id: number, patch: Partial<Task>) { setBulkDrafts((current) => current.map((task) => task.id === id ? { ...task, ...patch } : task)); setBulkError(""); }
  function addBulkDraft() { const project = projects[0] || defaultProjects[0]; const special = (specials[project] || ["待命名专项"])[0]; setBulkDrafts((current) => [...current, { id: -Date.now(), title: "", project, special, dueDate: todayKey(), priority: "中", repeat: "不重复", done: false, minutesToday: 0, timeLog: {}, attachments: [] }]); setBulkError(""); }
  function updateBulkLinks(id: number, value: string) { const current = bulkDrafts.find((task) => task.id === id); if (!current) return; const files = current.attachments.filter((attachment) => attachment.kind === "file"); const links = value.split(",").map((url) => url.trim()).filter(Boolean).map((url) => ({ id: `link-${id}-${url}`, kind: "link" as const, name: (() => { try { return new URL(url).hostname; } catch { return url; } })(), url })); updateBulkDraft(id, { attachments: [...files, ...links] }); }
  function saveBulkEdit() { if (bulkDrafts.some((task) => !task.title.trim())) { setBulkError("请先填写新增任务的名称，再保存全部。"); return; } const drafts = new Map(bulkDrafts.map((task) => [task.id, task])); setTasks((current) => [...bulkDrafts.filter((task) => !current.some((item) => item.id === task.id)), ...current.map((task) => drafts.get(task.id) || task)]); setBulkEditing(false); setBulkDrafts([]); setBulkError(""); }
  function cancelBulkEdit() { setBulkEditing(false); setBulkDrafts([]); setBulkError(""); }
  function renderTaskList() {
    return <div className="task-list">
      {groupedTasks.map((group) => <div className="project-group" key={group.project}>
        <div className="project-group-head"><span>{group.project}</span><small>{formatMinutes(group.specials.flatMap((item) => item.tasks).reduce((sum, task) => sum + taskMinutesToday(task), 0))} 今天</small></div>
        {group.specials.map((specialGroup) => <div className="special-group" key={specialGroup.special}>
          <div className="special-group-head"><span>{specialGroup.special}</span></div>
          {specialGroup.tasks.map((task) => <article className={`task ${task.done ? "done" : ""}`} key={task.id}>
            <button className="checkbox" aria-label={task.done ? "标记为未完成" : "标记完成"} onClick={() => toggleTask(task.id)}>{task.done ? "✓" : ""}</button>
            <div className="task-main"><strong>{task.title}</strong><div><span>{formatDate(task.dueDate)}</span>{task.repeat !== "不重复" && <span className="repeat-badge">↻ {task.repeat}</span>}{taskMinutesToday(task) > 0 && <span className="task-time">◷ {formatMinutes(taskMinutesToday(task))}</span>}{task.attachments.length > 0 && <span className="task-attachments"><span>📎 {task.attachments.length}</span>{task.attachments.map((attachment) => <a key={attachment.id} href={attachment.kind === "file" ? `${attachment.url}?filename=${encodeURIComponent(attachment.name)}` : attachment.url} target="_blank" rel="noreferrer" title={attachment.name}>{attachment.kind === "file" ? attachment.name : "链接"}</a>)}</span>}</div></div>
            <span className={`priority ${task.priority}`}>{task.priority}</span><button className="log-time" onClick={() => logTime(task.id)} title="记录 15 分钟">＋15m</button><button className="task-more" onClick={() => openEditTask(task)} aria-label="编辑任务" title="编辑任务">•••</button>
          </article>)}
        </div>)}
      </div>)}
    </div>;
  }
  function renderBulkEditor() {
    return <div className="bulk-editor"><div className="bulk-scroll"><table><thead><tr><th>任务</th><th>项目</th><th>专项</th><th>预计完成</th><th>优先级</th><th>重复</th><th>完成</th><th>附件</th></tr></thead><tbody>{bulkDrafts.map((task) => <tr key={task.id}><td><input className="bulk-title" value={task.title} onChange={(event) => updateBulkDraft(task.id, { title: event.target.value })} /></td><td><select value={task.project} onChange={(event) => { const project = event.target.value; updateBulkDraft(task.id, { project, special: (specials[project] || ["待命名专项"])[0] }); }}>{projectNames.map((project) => <option key={project}>{project}</option>)}</select></td><td><select value={task.special} onChange={(event) => updateBulkDraft(task.id, { special: event.target.value })}>{(specials[task.project] || ["待命名专项"]).map((special) => <option key={special}>{special}</option>)}</select></td><td><input type="date" value={task.dueDate} onChange={(event) => updateBulkDraft(task.id, { dueDate: event.target.value })} /></td><td><select value={task.priority} onChange={(event) => updateBulkDraft(task.id, { priority: event.target.value as Task["priority"] })}><option>高</option><option>中</option><option>低</option></select></td><td><select value={task.repeat} onChange={(event) => updateBulkDraft(task.id, { repeat: event.target.value as Repeat })}><option>不重复</option><option>每天</option><option>每周</option><option>每月</option></select></td><td className="bulk-done"><input type="checkbox" checked={task.done} onChange={(event) => updateBulkDraft(task.id, { done: event.target.checked })} /></td><td className="bulk-attachments-cell"><span>{task.attachments.length} 个</span><input value={task.attachments.filter((attachment) => attachment.kind === "link").map((attachment) => attachment.url).join(", ")} onChange={(event) => updateBulkLinks(task.id, event.target.value)} placeholder="链接" title="多个链接用逗号分隔" /></td></tr>)}<tr className="bulk-add-row" onClick={addBulkDraft}><td colSpan={8}>＋ 新增任务</td></tr></tbody></table></div>{bulkError && <div className="bulk-error">{bulkError}</div>}{bulkDrafts.length === 0 && <div className="empty">当前筛选下没有可编辑的任务。</div>}</div>;
  }
  function renderBulkPage() {
    return <section className="bulk-page panel"><div className="bulk-page-head"><div><span className="drawer-kicker">JMX / 全部具体事项</span><h2>批量编辑</h2><p>在一个表格中整理所有任务，可以直接修改，也可以新增任务。</p></div><div className="task-actions">{bulkEditing ? <><button className="secondary-button" onClick={() => startBulkEdit(tasks)}>重新加载</button><button className="primary-button" onClick={saveBulkEdit}>保存全部</button></> : <button className="primary-button" onClick={() => startBulkEdit(tasks)}>开始编辑</button>}<button className="primary-button" onClick={openTaskDrawer}>＋ 新增任务</button></div></div>{bulkEditing ? renderBulkEditor() : <div className="bulk-saved">已保存。点击“开始编辑”继续修改全部任务。</div>}</section>;
  }

  if (authStatus === "loading") return <main className="login-shell"><div className="login-card"><span className="brand-mark">j</span><h1>正在连接工作台</h1><p>正在准备云端数据……</p></div></main>;
  if (authStatus === "signed-out") return <main className="login-shell"><form className="login-card login-form" onSubmit={handleLogin}><span className="brand-mark">j</span><span className="drawer-kicker">JMX / 个人工作台</span><h1>登录工作台</h1><p>登录后可以在多台设备继续使用同一份数据。</p><label>邮箱<input type="email" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} autoComplete="username" placeholder="you@example.com" /></label><label>密码<input type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} autoComplete="current-password" placeholder="请输入密码" /></label>{loginError && <div className="login-error">{loginError}</div>}<button type="submit">登录</button></form></main>;

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">j</span><span>JMX / 工作台</span></div>
      <div className="profile"><div className="avatar">M</div><div><strong>Mercy</strong><span>一切尽在掌握</span></div><button className="more" aria-label="更多选项">•••</button></div>
      <nav className="nav" aria-label="主导航"><p className="nav-label">我的空间</p>{navItems.map(([id, label, icon]) => <button key={id} className={`nav-item ${activeNav === id && activeProject === "全部项目" ? "active" : ""}`} onClick={() => { setActiveNav(id); setActiveProject("全部项目"); setActiveSpecial("全部专项"); if (id === "bulk") startBulkEdit(tasks); else { setBulkEditing(false); setBulkDrafts([]); } }}><span className="nav-icon">{icon}</span>{label}</button>)}</nav>
      <div className="projects"><p className="nav-label">项目 / 专项</p><button className={activeProject === "全部项目" ? "project-active" : ""} onClick={() => { setActiveProject("全部项目"); setActiveSpecial("全部专项"); setActiveNav("today"); }}><i className="dot" />全部项目<span>{tasks.length}</span></button>{projectNames.map((project, index) => editingProject === project ? <form className="project-form" onSubmit={saveProjectEdit} key={project}><input autoFocus value={projectDraft} onChange={(event) => setProjectDraft(event.target.value)} aria-label="编辑项目名称" /><button type="submit">保存</button><button type="button" onClick={() => { setEditingProject(null); setProjectDraft(""); }}>×</button></form> : <div className={`project-tree ${activeProject === project ? "project-active" : ""}`} key={project}><div className="project-row"><button className="project-select" onClick={() => selectProject(project)}><i className={`dot ${projectColors[index % projectColors.length]}`} />{project}<span>{tasks.filter((task) => task.project === project).length}</span></button><button className="project-edit" aria-label={`编辑${project}`} title="编辑项目" onClick={() => { setEditingProject(project); setProjectDraft(project); }}>✎</button></div><div className="special-list">{(specials[project] || ["待命名专项"]).map((special) => editingSpecial?.project === project && editingSpecial.special === special ? <form className="special-form" onSubmit={saveSpecialEdit} key={special}><input autoFocus value={specialDraft} onChange={(event) => setSpecialDraft(event.target.value)} aria-label="编辑专项名称" /><button type="submit">保存</button><button type="button" onClick={() => { setEditingSpecial(null); setSpecialDraft(""); }}>×</button></form> : <div className="special-row" key={special}><button className={activeProject === project && activeSpecial === special ? "special-active" : ""} onClick={() => { setActiveProject(project); setActiveSpecial(special); setActiveNav("project"); }}>└ {special}</button><button className="special-edit" aria-label={`编辑${special}`} title="编辑专项" onClick={() => { setEditingSpecial({ project, special }); setSpecialDraft(special); }}>✎</button></div>)}{addingSpecialProject === project ? <form className="special-form" onSubmit={(event) => addSpecial(event, project)}><input autoFocus value={newSpecial} onChange={(event) => setNewSpecial(event.target.value)} placeholder="专项名称" aria-label="新专项名称" /><button type="submit">保存</button><button type="button" onClick={() => { setAddingSpecialProject(null); setNewSpecial(""); }}>×</button></form> : <button className="add-special" onClick={() => { setAddingSpecialProject(project); setNewSpecial(""); }}>＋ 新建专项</button>}</div></div>)}{showProjectInput ? <form className="project-form" onSubmit={addProject}><input autoFocus value={newProject} onChange={(event) => setNewProject(event.target.value)} placeholder="项目名称" /><button type="submit">保存</button><button type="button" onClick={() => { setShowProjectInput(false); setNewProject(""); }}>×</button></form> : <button className="add-project" onClick={() => setShowProjectInput(true)}>＋ 新建项目</button>}</div>
      <div className="sidebar-bottom"><button>◎ 设置</button><button>↗ 分享工作台</button></div>
    </aside>
    <section className="content">
      <header className="topbar"><div className="breadcrumbs">工作台 <span>/</span> {activeProject !== "全部项目" ? `${activeProject}${activeSpecial !== "全部专项" ? ` / ${activeSpecial}` : ""}` : activeNav === "today" ? "今天" : navItems.find((item) => item[0] === activeNav)?.[1]}</div><div className="top-actions"><button className="icon-button" aria-label="搜索">⌕</button><button className="icon-button" aria-label="通知">♢<b /></button><div className="mini-avatar">M</div></div></header>
      <div className="content-inner">
        <div className="mobile-context" aria-label="当前项目和专项">
          <label><span>项目</span><select value={activeProject} onChange={(event) => selectProject(event.target.value)}><option>全部项目</option>{projectNames.map((project) => <option key={project}>{project}</option>)}</select></label>
          <label><span>专项</span><select value={activeSpecial} onChange={(event) => { setActiveSpecial(event.target.value); setActiveNav("project"); }} disabled={activeProject === "全部项目"}><option>全部专项</option>{activeProject !== "全部项目" && (specials[activeProject] || ["待命名专项"]).map((special) => <option key={special}>{special}</option>)}</select></label>
        </div>
        <div className="welcome"><div><div className="eyebrow">{dateLabel} <span>☀</span></div><h1>早上好，Mercy <span>✦</span></h1><p>今天也给重要的事情留一点空间。</p></div><div className="weather" title="数据来自 Open-Meteo"><strong>{weather.temperature}</strong><span>{weather.summary}</span></div></div>
        <div className="stats-row"><div className="progress-card"><div className="progress-ring" style={{ "--progress": `${progress * 3.6}deg` } as React.CSSProperties}><strong>{progress}%</strong><span>完成</span></div><div><p>任务进度</p><strong>{completed} / {tasks.length} 项任务</strong><span>按项目与专项组织起来。</span></div></div><div className="stat-card today-time-card"><span className="stat-icon orange">◷</span><div><p>今日投入</p><strong>{formatMinutes(todayMinutes)}</strong><span>{projectNames.length} 个项目有记录</span></div><div className="today-top-list"><div className="today-top-head"><span>投入最多的任务</span><span>Top 5</span></div>{topTodayTasks.length ? topTodayTasks.map((task, index) => <div className="today-top-row" key={task.id}><b>{index + 1}</b><div><strong>{task.title}</strong><small>{task.project}</small></div><em>{formatMinutes(taskMinutesToday(task))}</em></div>) : <span className="today-top-empty">今天还没有投入记录</span>}</div></div><div className="heat-card"><div className="heat-head"><div><p>本月累计</p><strong>{formatMinutes(monthMinutes)}</strong></div><span>每天</span></div><div className="heatmap" aria-label="本月投入时间热力图">{heatmapDays.map((day, index) => <span key={`${day || "empty"}-${index}`} className={day ? `heat-level-${dailyMinutes[day] ? Math.min(4, Math.ceil((dailyMinutes[day] / maxDailyMinutes) * 4)) : 0}` : "heat-empty"} title={day ? `${day} · ${formatMinutes(dailyMinutes[day] || 0)}` : ""} />)}</div><div className="heat-legend"><span>少</span><i className="heat-level-0" /><i className="heat-level-2" /><i className="heat-level-4" /><span>多</span></div></div></div>
        {activeNav === "bulk" ? renderBulkPage() : <div className={`grid ${activeNav === "ideas" ? "ideas-mode" : ""}`}><section className={`tasks-panel panel ${activeNav === "ideas" ? "ideas-hidden" : ""}`}><div className="panel-head"><div><h2>{activeProject !== "全部项目" ? activeSpecial !== "全部专项" ? activeSpecial : activeProject : activeNav === "today" ? "今天要做" : "接下来"}</h2><span>{visibleTasks.filter((task) => !task.done).length} 项待完成 · {formatMinutes(visibleTasks.reduce((sum, task) => sum + taskMinutesToday(task), 0))} 今日投入</span></div><button className="primary-button" onClick={openTaskDrawer}>＋ 添加任务</button></div>
          <div className="filters">{["全部", "进行中", "已完成"].map((filter) => <button key={filter} className={taskFilter === filter ? "selected" : ""} onClick={() => setTaskFilter(filter)}>{filter}{filter === "全部" && <em>{visibleTasks.length}</em>}</button>)}</div>
          {bulkEditing ? renderBulkEditor() : renderTaskList()}
          {visibleTasks.length === 0 && <div className="empty">{activeNav === "upcoming" ? "暂时没有未来任务。" : "今天还没有任务，先添加一个具体事项吧。"}</div>}<button className="view-all" onClick={() => setTaskFilter("全部")}>查看全部任务 <span>→</span></button>
        </section>
        <section className={`ideas-panel panel ${activeNav === "ideas" ? "ideas-library" : ""}`}><div className="panel-head"><div><h2>{activeNav === "ideas" ? "想法库" : "灵感浮现"}</h2><span>{activeNav === "ideas" ? "LLM 细化入口预留中" : "先保存念头，后续再细化成任务"}</span></div><button className="round-add" aria-label="添加想法" onClick={() => setShowIdeaInput(true)}>＋</button></div>{showIdeaInput && <form className="idea-form" onSubmit={addIdea}><input autoFocus value={newIdea} onChange={(event) => setNewIdea(event.target.value)} placeholder="刚刚想到……" /><button type="submit">保存</button></form>}<div className="ideas-list">{ideas.map((idea) => <article className="idea" key={idea.id}><div className="idea-symbol">✦</div><div><strong>{idea.title}</strong><p>{idea.body}</p><span>{idea.time}</span></div><button className="idea-menu" aria-label="想法选项">•••</button></article>)}</div>{activeNav !== "ideas" && <button className="idea-link" onClick={() => setActiveNav("ideas")}>打开想法库 <span>→</span></button>}</section></div>}
        {activeNav === "today" && activeProject === "全部项目" && <section className="time-overview panel"><div className="time-overview-head"><div><h2>投入时间</h2><span>按项目查看今天与本月的节奏</span></div><div className="month-chip">本月汇总</div></div><div className="time-table"><div className="time-table-row time-table-label"><span>项目</span><span>今天</span><span>本月</span></div>{projectTime.map((item, index) => <div className="time-table-row" key={item.project}><span><i className={`dot ${projectColors[index % projectColors.length]}`} />{item.project}</span><strong>{formatMinutes(item.today)}</strong><strong>{formatMinutes(item.month)}</strong></div>)}<div className="time-table-row total"><span>全部项目</span><strong>{formatMinutes(todayMinutes)}</strong><strong>{formatMinutes(monthMinutes)}</strong></div></div></section>}
        <section className="focus panel"><div className="focus-copy"><span className="focus-label">今日一句</span><blockquote>“专注不是拒绝世界，<br />而是选择此刻最重要的事。”</blockquote><span className="focus-author">— 你的工作台</span></div><div className="focus-art"><span>✺</span><i /><i /><i /></div></section>
        {showTaskInput && <div className="drawer-layer" onMouseDown={() => setShowTaskInput(false)}><aside className="task-drawer" onMouseDown={(event) => event.stopPropagation()}><div className="drawer-head"><div><span className="drawer-kicker">{editingTaskId !== null ? "编辑具体事项" : "新增具体事项"}</span><h2>{editingTaskId !== null ? "编辑任务" : "添加任务"}</h2></div><button className="drawer-close" onClick={() => setShowTaskInput(false)} aria-label="关闭任务编辑">×</button></div><form className="drawer-form" onSubmit={addTask}><label>任务名称<input autoFocus value={newTask} onChange={(event) => setNewTask(event.target.value)} placeholder="具体事项要做什么？" /></label><div className="drawer-grid"><label>所属项目<select value={newTaskProject} onChange={(event) => { setNewTaskProject(event.target.value); setNewTaskSpecial((specials[event.target.value] || ["待命名专项"])[0]); }}>{projectNames.map((project) => <option key={project}>{project}</option>)}</select></label><label>所属专项<select value={newTaskSpecial} onChange={(event) => setNewTaskSpecial(event.target.value)}>{availableSpecials.map((special) => <option key={special}>{special}</option>)}</select></label></div><div className="drawer-grid"><label>预计完成时间<input type="date" value={newTaskDueDate} onChange={(event) => setNewTaskDueDate(event.target.value)} /></label><label>重复周期<select value={newTaskRepeat} onChange={(event) => setNewTaskRepeat(event.target.value as Repeat)}><option>不重复</option><option>每天</option><option>每周</option><option>每月</option></select></label></div><label>今日投入时间（分钟）<input className="drawer-minutes" type="number" min="0" value={newTaskMinutes} onChange={(event) => setNewTaskMinutes(event.target.value)} placeholder="0" /></label>{editingTaskId !== null && <div className="history-time"><span>补录历史投入</span><div className="drawer-grid"><label>投入日期<input type="date" max={todayKey()} value={historyLogDate} onChange={(event) => setHistoryLogDate(event.target.value)} /></label><label>补录分钟<input type="number" min="0" value={historyLogMinutes} onChange={(event) => setHistoryLogMinutes(event.target.value)} placeholder="0" /></label></div><small>保存时会追加到该日期，不会覆盖已有记录。</small></div>}{newTaskAttachments.length > 0 && <div className="drawer-attachments"><span>已有附件</span>{newTaskAttachments.map((attachment) => <div key={attachment.id}><a href={attachment.kind === "file" ? `${attachment.url}?filename=${encodeURIComponent(attachment.name)}` : attachment.url} target="_blank" rel="noreferrer">{attachment.name}</a><button type="button" onClick={() => removeTaskAttachment(attachment.id)} aria-label={`删除${attachment.name}`}>×</button></div>)}</div>}<label>添加外部链接<input type="url" value={newTaskLink} onChange={(event) => setNewTaskLink(event.target.value)} placeholder="https://..." /></label><label className="file-picker">添加文件<input type="file" onChange={(event) => setNewTaskFile(event.target.files?.[0] || null)} />{newTaskFile && <span>已选择：{newTaskFile.name}</span>}</label>{taskError && <div className="login-error">{taskError}</div>}<div className="drawer-actions"><button type="button" className="cancel" onClick={() => setShowTaskInput(false)}>取消</button><button type="submit" disabled={taskSaving}>{taskSaving ? "保存中…" : editingTaskId !== null ? "保存修改" : "添加任务"}</button></div></form></aside></div>}
      </div>
    </section>
  </main>;
}

import type { Todo } from "./types";

export type TaskTemplate = {
  category: string;
  title: string;
  uses: number;
  settings?: Partial<Todo> | null;
  source?: "appointment";
  suggestionCore?: string;
};

export type AppointmentTemplateSnapshot = {
  id:string;
  seriesId?:string;
  title:string;
  createdAt:string;
  settings:Partial<Todo>;
};

export function appointmentTemplateCutoff(now:Date) {
  const date=new Date(now);
  const day=date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth()-2);
  date.setDate(Math.min(day,new Date(date.getFullYear(),date.getMonth()+1,0).getDate()));
  return date;
}

export function findAppointmentCore(title:string,core?:string) {
  const phrase=core?.trim();
  if(!phrase)return null;
  const pattern=phrase.split(/\s+/).map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("\\s+");
  const match=new RegExp(pattern,"iu").exec(title);
  return match ? {start:match.index,end:match.index+match[0].length,text:match[0]} : null;
}

const appointmentKey=(title:string)=>title.trim().replace(/\s+/g," ").toLocaleLowerCase("de");

export function appointmentTemplates(items:readonly AppointmentTemplateSnapshot[],now=new Date()):TaskTemplate[] {
  const oldest=appointmentTemplateCutoff(now).valueOf();
  const recent=new Date(now);
  recent.setDate(recent.getDate()-14);
  const cores=new Map<string,{title:string;stamp:number}>();
  for(const item of items){
    const stamp=Date.parse(item.createdAt);
    if(!Number.isFinite(stamp) || stamp>now.valueOf())continue;
    const mark=findAppointmentCore(item.title,item.settings.suggestionCore);
    const key=mark ? appointmentKey(mark.text) : "";
    if(key && (!cores.has(key) || cores.get(key)!.stamp<stamp))cores.set(key,{title:mark!.text,stamp});
  }
  const titles=new Map<string,{ latest:AppointmentTemplateSnapshot; stamp:number; recent:Set<string> }>();
  for(const item of items){
    const stamp=Date.parse(item.createdAt);
    if(!Number.isFinite(stamp) || stamp<oldest || stamp>now.valueOf())continue;
    const full=appointmentKey(item.title);
    if(!full)continue;
    const matches=Array.from(cores.keys()).filter(core=>full.includes(core));
    for(const key of matches.length ? matches : [full]){
      const current=titles.get(key) ?? {latest:item,stamp,recent:new Set<string>()};
      if(stamp>current.stamp){current.latest=item;current.stamp=stamp;}
      if(stamp>=recent.valueOf())current.recent.add(item.seriesId || item.id);
      titles.set(key,current);
    }
  }
  return [...titles].map(([key,{latest,stamp,recent}])=>{
    const core=cores.get(key)?.title;
    return {
      category:latest.settings.tags?.find(tag=>tag.startsWith("c:"))?.slice(2) ?? "",
      title:core ?? latest.title,
      ...(core ? {suggestionCore:core} : {}),
      uses:recent.size,settings:latest.settings,source:"appointment" as const,stamp,
    };
  }).sort((a,b)=>b.uses-a.uses || b.stamp-a.stamp || a.title.localeCompare(b.title,"de"))
    .map(({stamp,...template})=>template);
}

export function templateSettings(todo: Todo): Partial<Todo> {
  return {
    suggestionCore: todo.suggestionCore,
    description: todo.description,
    descriptionRuns:todo.descriptionRuns,
    notes: todo.notes,
    priority: todo.priority,
    reminder: todo.reminder,
    reminderMinutes: todo.reminderMinutes,
    location: todo.location,
    travelBefore: todo.travelBefore,
    travelAfter: todo.travelAfter,
    travelMode: todo.travelMode,
    color: todo.color,
    plannedDate: todo.plannedDate,
    time: todo.time,
    deadline: todo.deadline,
    duration: todo.duration,
    tags: todo.tags.filter(tag => !/^(auto:|h:|d:|q:|note-origin:|note-todo:|stored$|k:)/.test(tag)),
    subtasks: todo.subtasks.map(task => ({ ...task, done: false })),
  };
}

export function applyTaskTemplate(current: Todo, template: TaskTemplate, preserveSlot: boolean, useSuggestedDuration = false): Todo {
  const settings = template.settings ?? {};
  if (template.source === "appointment") {
    return {
      ...current,
      title: template.title,
      ...(current.suggestionCore || template.suggestionCore ? {suggestionCore:template.suggestionCore} : {}),
      color: settings.color ?? current.color,
      location: settings.location || current.location,
      travelBefore: settings.travelBefore ?? current.travelBefore,
      travelAfter: settings.travelAfter ?? current.travelAfter,
      travelMode: settings.travelMode || current.travelMode,
      duration: useSuggestedDuration ? settings.duration ?? current.duration : current.duration,
    };
  }
  const categories = [...new Set([...current.tags, ...(settings.tags ?? []), ...(template.category?["c:"+template.category]:[])])];
  return {
    ...current,
    ...settings,
    id: current.id,
    createdAt: current.createdAt,
    position: current.position,
    seriesId: current.seriesId,
    done: current.done,
    title: template.title,
    tags: categories,
    subtasks: settings.subtasks?.map(task => ({ ...task, id: crypto.randomUUID(), done: false })) ?? current.subtasks,
    ...(preserveSlot ? { plannedDate: current.plannedDate, time: current.time, duration: current.duration ?? settings.duration ?? null } : {}),
  };
}

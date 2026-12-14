import type { Todo } from "./types";

export type TaskTemplate = {
  category: string;
  title: string;
  uses: number;
  settings?: Partial<Todo> | null;
  source?: "appointment";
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

export function appointmentTemplates(items:readonly AppointmentTemplateSnapshot[],now=new Date()):TaskTemplate[] {
  const oldest=appointmentTemplateCutoff(now).valueOf();
  const recent=new Date(now);
  recent.setDate(recent.getDate()-14);
  const titles=new Map<string,{ latest:AppointmentTemplateSnapshot; stamp:number; recent:Set<string> }>();
  for(const item of items){
    const stamp=Date.parse(item.createdAt);
    if(!Number.isFinite(stamp) || stamp<oldest || stamp>now.valueOf())continue;
    const key=item.title.trim().toLocaleLowerCase("de");
    if(!key)continue;
    const current=titles.get(key) ?? {latest:item,stamp,recent:new Set<string>()};
    if(stamp>current.stamp){current.latest=item;current.stamp=stamp;}
    if(stamp>=recent.valueOf())current.recent.add(item.seriesId || item.id);
    titles.set(key,current);
  }
  return [...titles.values()].sort((a,b)=>b.recent.size-a.recent.size || b.stamp-a.stamp ||
    a.latest.title.localeCompare(b.latest.title,"de")).map(({latest,recent})=>({
    category:latest.settings.tags?.find(tag=>tag.startsWith("c:"))?.slice(2) ?? "",
    title:latest.title,uses:recent.size,settings:latest.settings,source:"appointment",
  }));
}

export function templateSettings(todo: Todo): Partial<Todo> {
  return {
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

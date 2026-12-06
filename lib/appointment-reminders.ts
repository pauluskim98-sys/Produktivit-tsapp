import type { Todo } from "./types";

export const reminderOptions = [
  [0, "Aus"], [5, "5 Min. vorher"], [10, "10 Min. vorher"],
  [15, "15 Min. vorher"], [30, "30 Min. vorher"], [60, "1 Std. vorher"],
  [120, "2 Std. vorher"], [1440, "1 Tag vorher"], [2880, "2 Tage vorher"],
  [10080, "1 Woche vorher"],
] as const;

export function validReminderMinutes(value:unknown):value is number {
  return reminderOptions.some(([minutes])=>minutes===value);
}

export function storedReminderMinutes(value:number){
  return value===1 ? 1440 : validReminderMinutes(value) ? value : 0;
}

export function reminderMinutes(todo:Pick<Todo,"reminder"|"reminderMinutes">){
  return todo.reminderMinutes ?? (todo.reminder ? 1440 : 0);
}

export function readReminderTimeZone(value:unknown){
  if(typeof value!=="string" || value.length>80)return null;
  try {return new Intl.DateTimeFormat("en",{timeZone:value}).resolvedOptions().timeZone;}
  catch {return null;}
}

export function reminderClock(timeZone:string){
  const format=new Intl.DateTimeFormat("sv-SE",{
    timeZone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",
  });
  return (day:string,time:string)=>{
    const target=Date.parse(`${day}T${time || "09:00"}:00Z`);
    if(!Number.isFinite(target))return NaN;
    let instant=target;
    for(let i=0;i<3;i++){
      const local=Date.parse(format.format(new Date(instant)).replace(" ","T")+":00Z");
      const offset=target-local;
      if(!offset)break;
      instant+=offset;
    }
    return instant;
  };
}

export type DueAppointment = {id:string;title:string;day:string;time:string;due:number;overdue:boolean};

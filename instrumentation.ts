import { accountConfig } from "./lib/private-account";
export async function register() {
  if(process.env.NEXT_RUNTIME==="nodejs" && process.env.NEXT_PHASE!=="phase-production-build" && accountConfig().mode==="private"){
    const {startAppointmentEmailScheduler}=await import("./lib/appointment-reminder-mail");
    startAppointmentEmailScheduler();
  }
  if (
    accountConfig().mode === "local" && process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { startCalendarScheduler } = await import("./lib/calendar/scheduler");
    startCalendarScheduler();
    const { startTodoistScheduler } = await import("./lib/todoist-sync");
    startTodoistScheduler();
  }
}

import Planner from "@/components/planner";
import { accountConfig } from "@/lib/private-account";
export const dynamic = "force-dynamic";

export default function LifemapPage() {
  return <Planner privateAccount={accountConfig().mode==="private"}/>;
}

import { redirect } from "next/navigation";

// The appliance admin lives on its own site (see proxy.ts), so this route
// has no page of its own. Send anyone who lands here back to the dashboard.
export default function AppliancesPage() {
  redirect("/superadmin");
}

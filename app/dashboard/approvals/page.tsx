import { redirect } from "next/navigation";

export default function DashboardApprovalsRedirect() {
  redirect("/admin/approvals");
}
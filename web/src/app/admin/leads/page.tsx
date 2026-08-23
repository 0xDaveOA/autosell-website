import { AdminLeadsDashboard } from "@/components/admin/AdminLeadsDashboard";

export const metadata = {
  title: "Admin — Inspection leads",
  robots: { index: false, follow: false },
};

export default function AdminLeadsPage() {
  return <AdminLeadsDashboard />;
}

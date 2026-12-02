import { redirect } from "next/navigation";
import { routes } from "@/lib/routes";

// My applications (F59) is now a tab on the job posts page, so this address only sends old links there.
export default function ApplicationsPage() {
  redirect(routes.vendorArea.applications);
}

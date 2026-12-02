import { redirect } from "next/navigation";
import { routes } from "@/lib/routes";

// One application's outcome now shows on its job post (F60, F61), so this address only sends old links there.
export default async function ApplicationPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  redirect(routes.vendorArea.job(jobId));
}

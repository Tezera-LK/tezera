import { redirect } from "next/navigation";
import { routes } from "@/lib/routes";

// The old "application sent" screen. Applying now shows its message on the job post itself
// (?sent=1, F58), so this address only sends old links there.
export default async function ApplicationSentPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  redirect(`${routes.vendorArea.job(jobId)}?sent=1`);
}

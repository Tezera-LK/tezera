import { redirect } from "next/navigation";
import { routes } from "@/lib/routes";

// The old "request accepted" screen (V49). Accepting now shows its message on the request page
// itself (?done=accepted, F49), so this address only sends old links there.
export default async function RequestAcceptedPage({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  redirect(`${routes.vendorArea.request(requestId)}?done=accepted`);
}

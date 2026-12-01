"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { addForumReply, addForumThread, voteForum } from "@/lib/data/attendee";
import { routes } from "@/lib/routes";

// Writes for Forums (Figma C12, C48, C51).

const r = routes.attendeeArea;

// back to the Forums page or thread the button was on; anything else goes to Forums
const back = (from: string) => (from.startsWith(r.community) && !from.includes("//") ? from : r.community);

const text = (form: FormData, name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max);

// ▲ and ▼ beside a thread or reply (C12, C48). ▲ upvotes; ▼ takes the upvote back.
export async function voteOnForum(threadId: string, replyId: string | null, up: boolean, from: string) {
  const session = await requireRole("attendee");
  await voteForum(session, threadId, replyId, up);
  revalidatePath(r.community);
  redirect(back(from));
}

// "Reply" under a thread (C48).
export async function replyToThread(threadId: string, form: FormData) {
  const session = await requireRole("attendee");
  const body = text(form, "text", 1000);
  if (!body) redirect(`${r.thread(threadId)}?error=reply#reply`);
  const result = await addForumReply(session, threadId, body, new Date());
  revalidatePath(r.community);
  redirect(result.ok ? `${r.thread(threadId)}?sort=new#replies` : r.community);
}

// "Post" in New post (C51): opens the new thread.
export async function postThread(form: FormData) {
  const session = await requireRole("attendee");
  const eventId = text(form, "board", 100);
  const title = text(form, "title", 120);
  const body = text(form, "body", 2000);
  if (title.length < 3) redirect(`${r.community}?dialog=new&error=title`);
  const result = await addForumThread(session, eventId, title, body, new Date());
  if (!result.ok) redirect(`${r.community}?dialog=new&error=board`);
  revalidatePath(r.community);
  redirect(r.thread(result.value.id));
}

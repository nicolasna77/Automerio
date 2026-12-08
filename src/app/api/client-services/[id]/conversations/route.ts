import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { getSession } from "@/lib/session";
import { assertCanReadClientService } from "@/lib/client-service-access";
import { getConversationDays, getConversations } from "@/lib/conversations";
import { parisDayRange } from "@/lib/paris-day";
import { CONVERSATION_LIMIT, FILTERED_CONVERSATION_LIMIT } from "@/lib/conversation-limits";
import { readListLimit } from "@/lib/list-limit";

// Consultée en polling par la messagerie du tableau de bord ; « ?day=AAAA-MM-JJ »
// ne garde que les conversations actives ce jour-là (heure de Paris) ;
// « ?limit= » agrandit la liste (« Afficher plus »).
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!(await assertCanReadClientService(id, session.user.id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const search = new URL(request.url).searchParams;
  const dayParam = search.get("day");
  const day = dayParam ? parisDayRange(dayParam) : null;
  if (dayParam && !day) {
    return NextResponse.json({ error: (await getTranslations("Actions"))("invalidDay") }, { status: 400 });
  }

  const limit = readListLimit(search.get("limit"), day ? FILTERED_CONVERSATION_LIMIT : CONVERSATION_LIMIT);
  const [conversations, days] = await Promise.all([getConversations(id, day, limit), getConversationDays(id)]);
  return NextResponse.json({ conversations, days });
}

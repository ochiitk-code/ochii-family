import { redirect } from "next/navigation";

/** 献立機能は廃止（古いリンクはガチャへ） */
export default function MealPage() {
  redirect("/gohan/gacha");
}

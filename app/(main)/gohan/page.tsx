import { redirect } from "next/navigation";

/** 献立機能は廃止。ごはんタブはガチャから始める */
export default function GohanPage() {
  redirect("/gohan/gacha");
}

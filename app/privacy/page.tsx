export const metadata = { title: "プライバシーポリシー | おちいファミリー" };

export default function PrivacyPage() {
  return (
    <main className="login" style={{ maxWidth: 640, gap: 12, lineHeight: 1.8 }}>
      <h1 className="title">プライバシーポリシー</h1>
      <p>「おちいファミリー」は、落井家の家族5人だけが使う、家庭内の予定・ToDo・買い物などを共有するためのアプリです。一般の方向けのサービスではありません。</p>
      <h2 className="h2">取り扱う情報</h2>
      <ul>
        <li>家族が登録した予定、ToDo、買い物リスト、食べたいもの、ポイント、一言</li>
        <li>Googleカレンダーを連携した場合：選んだカレンダーの予定（タイトル・日時・場所）。読み取りのみで、Googleカレンダーへの書き込みは行いません</li>
        <li>夜の通知を受け取る端末の通知用情報</li>
      </ul>
      <h2 className="h2">利用目的</h2>
      <p>家族の予定や家事を共有し、朝のLINE通知と夜のプッシュ通知で家族に知らせるためだけに使います。広告や分析には使いません。</p>
      <h2 className="h2">第三者への提供</h2>
      <p>第三者への提供や販売はしません。データは、アプリの動作に必要なサービス（Vercel、Supabase、LINE、Google）上でのみ処理します。Google APIから受け取った情報の利用は、Google API Services User Data Policy（Limited Use の要件を含む）に従います。</p>
      <h2 className="h2">連携の解除・削除</h2>
      <p>Googleカレンダーの連携は、アプリの設定画面からいつでも解除でき、解除すると取り込んだ予定も削除されます。Googleアカウントの「サードパーティ製のアプリとサービス」からもアクセス権を取り消せます。</p>
      <h2 className="h2">お問い合わせ</h2>
      <p>ochiitk@gmail.com</p>
    </main>
  );
}

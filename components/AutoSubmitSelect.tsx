"use client";

/** 選んだらすぐ送信するセレクト（サーバーアクションのフォームの中で使う） */
export default function AutoSubmitSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}

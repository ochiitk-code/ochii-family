-- 買い物の「お店」を自由に入力できるようにする（スーパー・ドラッグストア・その他に加えて、お店の名前）
alter table shopping_items drop constraint if exists shopping_items_store_check;
alter table shopping_items add constraint shopping_items_store_len check (char_length(store) between 1 and 20);

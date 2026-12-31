# 福岡 公共交通3D（fukuoka-city-transit-3d）

福岡市の地下鉄3線・JR5線・西鉄電車3線・西鉄バス全186系統の動きを、時刻表からの
推定位置で3D地図上に表示する静的サイト。Mobility Design Lab のホームページ
（mobilitydlab.com）配下での公開用。

- 公開URL（予定）: https://mobilitydlab.com/fukuoka-city-transit-3d/
- 版マーカー: `2026-12-31-icons-v1`（index.html の meta `fukuoka-transit-version` と
  data/manifest.json の `version`）
- データ取得日: 2026-12-30T16:25:07.693Z（UTC。画面の「データと出典」にも表示）
- 書き出し日時: 2026-12-30T23:00:23.337238+00:00（UTC）

## 構成

- `index.html` — 入口（静的データ読み込みの指定を含む）
- `assets/index-*.js` / `index-*.css` — アプリ本体（Space版と同一コード）
- `data/manifest.json` — データ一覧・取得日・収録数
- `data/*.json.gz.b64` — 分割したデータセット（core / routes / shapes /
  trips-1・2 / geo-buildings / geo-base）。gzip圧縮JSONをbase64テキスト化
  したもので、全ファイルがUTF-8テキスト。ブラウザ側でbase64デコード→
  解凍→結合して使う

## 注意

- 車両位置は時刻表からの推定です。GPS・遅延・運休・臨時便・年末年始等の
  特別ダイヤは反映されません。事業者の公式情報ではない非公式の可視化です。
- 静的公開版のため自動更新はありません。ダイヤ改正等への追随には、
  元のSpaceでデータを更新したうえで再書き出し（export.py）して
  このフォルダを再pushする必要があります。
- 出典・ライセンス: 福岡市交通局 時刻表Excel（CC BY）／ JR九州・西日本鉄道
  公式時刻表の転記 ／ 国土交通省 国土数値情報「バスルート」「バス停留所」
  （CC BY 4.0）／ OpenStreetMap contributors（ODbL）。詳細は画面の
  「データと出典」を参照。

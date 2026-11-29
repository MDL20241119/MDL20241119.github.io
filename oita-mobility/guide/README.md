# 大分市の交通空白マップ：使い方マニュアル

2026年11月29日改訂。現行版は「行って帰れる？」→「乗れる場所」（地図の下に時間帯の集計例）→「現状分析」→「改善・出典」の4章。実画面を8点使用し、PDFは8ページです。

- 現行版の公開画面を2026年11月29日に撮影し、`screens/guide-20261129/` に保存。乗り降り画面は架空のサンプル、往復と時間帯別の図は日付を指定した操作例です。
- 現行Web：`index.html`。
- 現行PDF：`manual-current.pdf`。`manual-3.pdf` と `oita-mobility-catalog.pdf` は既存リンク向けの同一内容の別名です。
- 旧版：`archive-2.html` と `archive-2.pdf`。以下は旧版の資産・生成手順で、現行版の説明ではありません。

---

## 大分モビリティ・アトラス 2.0：ビジュアルカタログ

2026年11月27日改訂。18ページと読者別の入口を維持し、P03を4機能、P07を停留所への徒歩圏、P08を用事に合う往復、P13を乗降・OD実績に更新。WebとPDFは同じ原稿から生成する。

- `index.html`：同じ原稿から作るレスポンシブWeb版。実画面はクリックで元の写真を開く。
- `oita-mobility-catalog.pdf`：3:4縦型、18ページ。各ページから対象機能へリンク。
- `screens/`：9月24日の公開画面と、11月27日の同一配信コミットをブラウザーで操作した画面。撮影日を区別し、図・データは描き替えていない。
- `scripts/catalog/oita-mobility-content.json`：編集用原稿。
- `scripts/catalog/oita-mobility-navigation.json`：5つの読者別ルート、ページ案内、重要語・数字、機能リンク名。
- `scripts/catalog/oita-mobility-screens.json`：撮影URL、日付、画像サイズ、SHA-256。

PEOPLEの操作例は大分駅前からあけのアクロスタウン、PEOPLEは2026年9月24日。ATLASは大分市からへつぎ病院を2026年11月27日の条件で計算。代表点と公開時刻表の説明例であり、市の実測値ではない。RIDERSHIPの画面は架空ODの例。LABの費用比較写真は「操作説明用の仮定」と明記し、改善後23万人・年間追加費用1,200万円を仮入力したもの。実際の施策評価・見積・利用実績ではない。実績記録ボタンは使用していない。

PDFはNoto Sans JP Regular/Black（SIL Open Font License 1.1）の静的TrueTypeフォントを埋め込み。英数字はDejaVu Sans Boldを埋め込み。フォントはビルド用で、このリポジトリには同梱しない。静的TTFを次の名称で用意して再生成する。

```bash
python3 scripts/build-oita-mobility-catalog.py --font-dir /absolute/path/to/fonts
# NotoSansJP-Regular.ttf / NotoSansJP-Black.ttf
```

再生成時はPDF全18ページのレンダリング、本文抽出、リンク、Webの小画面レイアウトを確認する。地図内の地理院タイル等の出典表示を保持し、データの取得日と基準日を混同しない。

## 読者別の案内

| 読む人 | まず読むページ | 最初に開く機能 |
| --- | --- | --- |
| 住民・家族・支援者 | P04-06 | PEOPLE |
| 自治体・まちづくり担当 | P07-12（根拠はP14-16） | ATLAS |
| 交通事業者・企画担当 | P10-13（基準はP07） | LAB |
| 病院・店舗・学校 | P09（地域比較はP07-08） | ATLASの送迎資源 |
| 研究・データ担当 | P14-16（詳細分析はP13） | DATA |

PDFの大きなページ番号は実ページと一致させる。P02の色面から該当ページへ移動でき、全ページの下部からP02へ戻れる。Webは役割別の入口、説明への内部リンク、アプリへの外部リンクを分離。重要語・数字のパネルは、指標の単位・解釈上の制約を隣接表示する。例の数値を実績として強調しない。

以前のGoogle Drive PDFを参照して更新。連携アプリに元ファイルの上書き権限がないため、新版PDFをサイト内で直接公開し、サイト内のカタログ導線を新版へ切り替える。従来のDriveリンクは旧版の参照資料として保持する。

- [公開Web版](https://mobilitydlab.com/oita-mobility/guide/)
- [公開PDF](https://mobilitydlab.com/oita-mobility/guide/oita-mobility-catalog.pdf)
- [旧版の参照資料（Google Drive）](https://drive.google.com/file/d/1bTt_c9r_rdCrFj-znXEtuUIngGnVp8Ix/view)

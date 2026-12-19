# P155 思緒銀行 IdeaBank V0.005 — Knowledge Network
2026-12-17 · 本機原型，SDS v4.0 目標（未完整驗收）

## 升級
1. 在舊版「我的銀行」匯出知識備份 JSON。
2. 解壓新版到新資料夾，Chrome 開啟 index.html。
3. 新版「我的銀行」→「匯入知識備份」，選擇舊版 JSON。匯入會完整取代新版資料，請先備份新版現有資料。
4. 選「研究構想庫 · Research Ideas」或「術語知識庫 · TermWiki」。
V0.001、V0.002 備份均可匯入；同來源瀏覽器可讀取舊 localStorage，但 file:// 不保證跨資料夾一致。舊版本 key 保留，不覆寫。新版備份採 p155.bank.v3。

## Research Ideas 研究構想庫
- 對既有或新匯入的研究構想類型來源，各自自動建立研究構想（不因同名擅自合併），也可自行新增無對話來源的構想。
- 階段：初步靈感、探索中、研究設計、研究執行、已完成、暫緩；由使用者手動設定。
- 研究計畫欄位：研究背景與動機、研究問題、假說／待驗證命題、方法與設計、資料來源與衡量指標、下一步行動、備忘與限制。初始計畫欄位留空，原始萃取紀錄另列，避免自動填入未確認資訊。
- 可搜尋標題、內容、標籤、關聯術語與來源，依研究階段篩選。
- 可勾選 TermWiki 相關詞條並儲存，點選已連結詞條進入詞條頁。詞條合併時現有關聯轉至目標詞條；不存在的關聯會提示，下一次編修儲存移除。
- 可手動整合研究構想，保留雙方來源與舊計畫歷程。目標構想已有欄位優先，空白欄位採另一方；其他內容保留在歷程。來源亦能拆為獨立構想，各自管理。
- 可編修計畫，保留變更前的欄位內容；歷程不是完整操作稽核。刪除無來源構想需確認。個別對話來源仍在「我的銀行」管理。
- 匯出已儲存研究計畫為 Markdown，含計畫內容、相關詞條與來源摘要及原對話網址（不含完整原文）。未儲存修改不會匯出。
- 範例與真實資料不互相合併或連結。

## 延續功能
TermWiki 保留舊版功能：正規化後同名同語言分組、別名、人工統一定義、來源記錄、詞條合併拆分、修訂歷程。仍需人工消歧，不自動判斷同義詞。
Extension V0.0.7 不需重新安裝；原匯入、AI 提示詞複製與 JSON 貼回、人工審閱、去重及入庫功能保留。原始對話僅暫存於記憶體，持久化只保存整理後知識、連結與來源識別。
目前仍無 AI API、登入、跨裝置同步、正式主視覺、P101 分析與正式部署。資料在 localStorage，無本機加密；請勿在不可信共用裝置保存敏感資料，備份亦應妥善保管。後續正式資料庫採 SDS v4.0 安全原則（Auth、RLS、RPC Only）。三語基本 UI 已實作，完整語言切換與實機驗收尚待測試。
若 file:// 儲存或剪貼簿受限，可在新版資料夾使用 Python 本機靜態伺服器：python -m http.server 8000 --bind 127.0.0.1，開啟 http://127.0.0.1:8000/。

## 測試
node --check core.js
node --check wiki.js
node --check app.js
node tests/test.cjs
node tests/wiki-test.cjs
node tests/research-test.cjs

三套核心測試、語法與 HTML ID/翻譯鍵檢查通過；既有真實擷取 JSON 相容性測試通過（45 訊息、25 輪，未附原文）。開發環境缺少可運行 Chromium，因此尚未完成實機 UI 測試。

## GitHub Pages 測試
此站僅供非敏感／虛構資料測試。網站程式公開；瀏覽器本機資料不會自動上傳至 GitHub，但同源網站（同一 bagilu.github.io 網域）可能存取 localStorage，正式私密資料需等隔離、登入及資料庫安全驗收。未導入 P101 分析。

## V0.004 — Knowledge Tree
- 頂部「知識樹」可新增根主題與子主題、編修名稱／說明、移動父節點及展開收合。
- 分類只保存術語、研究構想與知識命題的連結，同一知識可跨主題，多重分類不複製內容；未分類清單提示未納入的知識。
- 移除主題須先移動／移除子主題；僅移除分類連結，保留原知識。禁止循環與失效父節點（最多 30 層、1000 主題）。
- 術語與研究構想合併時重新指向目標；刪除原始知識時清除失效分類連結。
- 備份格式 p155.bank.v4，支援 v1–v3 還原；同一網站來源會讀取既有 V0.003 資料。另存新 key，不清除舊版。請定期匯出備份。
- 本版仍為手動分類，不是 AI 自動分類；搜尋可連結知識、依類型篩選。知識命題的「開啟原知識」透過我的銀行標題搜尋，詞條及構想則定位至對應項目。
- 新增測試：node tests/tree-test.cjs。既有匯入、TermWiki、Research Ideas 核心測試皆通過。

## V0.005 — Knowledge Network
- 互動 Canvas 圖：主題、術語、研究構想、知識命題四色節點；點選、聚焦鄰居、拖移畫布、縮放、還原視角、搜尋及類型篩選。圖最多顯示 80 節點，以聚焦或搜尋縮小範圍；另備可鍵盤操作的節點列表。
- 既有主題階層、主題分類及研究關聯術語由系統依實際結構呈現為虛線；人工關係為實線，指向關係具有箭頭。「相關」為無向；支持、質疑、前置概念、應用於為有向。人工判斷不等於外部證據或已驗證因果。
- 從節點建立人工關聯，填寫證據備忘；移除人工關聯不刪除知識。合併詞條或構想會重指向關聯、略過自連結並整併重複關係備忘；刪除原知識則清理失效邊。
- 備份 p155.bank.v5，支援 v1–v4；同網站讀取既存 V0.004 資料，原儲存 key 保留。未接雲端資料庫，請僅以非敏感資料測試。
- 不做 AI 自動推論或自動生成語意關係；畫面顯示的是已整理的實際連結，不是統計因果模型。
- 新增 node tests/network-test.cjs；既有各項核心測試通過。

## V0.006 — private cloud test

- Existing local workspaces are unchanged; users can sign in to the separate cloud workspace and explicitly save curated knowledge. Login itself never uploads local data.
- The first authorized account is provisioned separately by the database administrator using the shared Auth account. No public registration or project-role self-grant.
- The cloud data stays in browser memory while signed in. No Auth token or cloud workspace is written to localStorage; sign-out clears cloud UI and returns to the local workspace. Downloads are explicit. Avoid confidential data until full end-to-end acceptance; shared-origin GitHub Pages is not a dedicated security origin and the database is not end-to-end encrypted.
- Database: Dublin01, private schema `p155_data`, owner-bound RLS policies, invoker functions `public.p155_load` and `public.p155_save`; anonymous execution revoked. Existing Auth and other P projects unchanged. The migration is `sql/P155_cloud_v006.sql`. Separate initial access provisioning is not included in the public repository.
- Snapshot uses p155.bank.v5 and an optimistic revision number. Maximum serialized JSON is 2 MB at the server, conservative 1.9 MB in the browser. An outdated save returns a conflict without overwrite. Export the current backup before reloading. A full snapshot is intentional for this proof of concept; future normalized data model can follow.
- Database role-simulated tests: approved load/create/update, unauthorized load/save, RLS isolation, stale revision rejection, unknown top-level key rejection, anon privilege check, transaction rollback. Security advisors show no findings named P155 at deployment time. Other projects were not altered. Five existing Node tests pass; optional browser test requires an installed Chromium binary. Real-account login and cross-device acceptance remain pending.

## V0.007 — Knowledge Search and review selection

- One search across TermWiki, research ideas, knowledge claims, and knowledge tree topics. Current curated title, aliases, tags, definitions, plan fields, linked term titles, source record titles/content and source titles are indexed in memory. No original transcripts, revision history, external calls, search logs or new database fields are included.
- Unicode NFKC/case-insensitive substring matching; whitespace-delimited keywords use AND, title and alias matches rank above body matches. Type, language, and example/personal filters; results are paginated by 30. Same-title claims remain distinct via record IDs.
- Related knowledge ranks existing explicit/manual or structural links first, then shared topic/tag and literal text matches. Inferred suggestions are labeled and never create relations automatically. This is not an embedding-based semantic search.
- Workspace switch clears the search UI and index, without cloud uploads. Existing p155.bank.v5 backups and V0.006 storage key are unchanged.
- Review now includes Select all, Deselect all, and live selection counts; individual review and explicit save remain unchanged. Controls apply to pending rows only.
- Six Node suites passed including retrieval identity, ranking, normalization, filtering, reasons, and example isolation. Full cloud end-to-end authentication remains pending.

## V0.008 — knowledge curation

- New curation workbench: queues for terms without synthesized definitions, differing extracted texts, no linked conversation, name/alias overlap groups, all terms and saved conversation source index. Personal knowledge is the default; examples can be inspected separately.
- Name overlap is normalized exact equality (case/width/whitespace), not semantic equivalence. Compare two entries side by side; only explicit confirmation invokes the existing merge, keeping source records, revision history and remapped topic/network links. Differing text is not evidence of contradictory meanings.
- Manual term creation adds a TermWiki profile with optional aliases and definition, no invented source record. Same normalized title/language for a personal term is rejected; cross-language or alias collisions are only suggestions.
- Saved source index groups valid URLs and shows stored extracted record references. Missing URLs are separate records, not assumed to be the same conversation. No external data fetching or indexing of raw transcripts. Workspace switch/reset clears curation form and views.
- No schema or cloud API change. Seven Node suites passed, including source grouping, example isolation, duplicate rejection, backup roundtrip and merge remapping. Account-based cross-device end-to-end acceptance remains pending.

## V0.009 — knowledge reuse

- Select curated terms, research ideas, claims, and topics from search or the reuse workspace; term/idea/claim detail pages also offer an add/remove button.
- Compose an editable discussion goal and one of five modes (concept synthesis, research design, critical review, literature search strategy, open discussion), with Chinese/English/Japanese response instructions. Preview the generated structured prompt; copy or download explicitly. No AI API call or automatic external transmission.
- Includes only explicitly selected knowledge and relations between selected materials. K01/R01 references identify material and local saved source records. Original transcript text is not accessed. Curated records are not independently verified evidence. Optional source titles and sanitized URLs are off by default; extracted summaries can be omitted, except when a term/idea has no synthesized material. Fictional examples are labeled.
- Selection and draft are memory-only, cleared on workspace switch/backup restore/refresh; no schema, database or extension change. Cap at 30 materials and 120,000 prompt characters; oversize prompts remain visible but cannot be copied/downloaded through the controls until reduced.
- Eight Node test suites passed including privacy defaults, explicit source opt-in, unselected data exclusion, translated instructions and size guards. Real-account cross-device cloud acceptance remains pending.

## V0.010 — Conversation Deep Reader / 對話深度閱讀器
- Import an Extension V0.0.7 text capture, choose Freeze to archive, enter a unique thread code (e.g. P155-01), confirm local storage. Existing IDs cannot be overwritten. Capture completeness indicators are preserved; captures are text only (not screenshots, files, or rich rendering).
- Select text within one message, select one of five colors and optionally enter a note. Save; annotations store exact UTF-16 offsets and quoted text against the frozen message. Overlap supported; dotted underline denotes overlapping marks, first mark controls the displayed color. Edit color/note, delete, search, and jump to the message in the right panel.
- Separate browser IndexedDB, no raw originals in existing knowledge backups or cloud RPCs; cloud mode hides archives. Data is not encrypted and stays in the browser/profile. Export each archive (including annotations) as JSON; restore validates quotes and refuses collisions. Browser data removal can erase the archives. Cloud sync is deferred pending security/data design. No changes to Extension or database.
- Unit test: `node tests/archive-test.cjs`. Existing knowledge tests unchanged.

## V0.011 — Cross-thread annotation index and reviewed knowledge transfer
- In Conversation Reader, switch between Archive shelf and All annotations. Search across archived thread IDs, titles, marked text and notes; filter color, thread, personal/example scope, and notes only. Personal scope is default. Fifty results per page.
- Select “Save to knowledge bank” from an annotation, choose term, research idea or knowledge claim, title, edited content, language and tags; explicit confirmation is required. The initial content is the personal note when present, otherwise the selected quote. The original URL and original message identifiers are opt-in; archive code, frozen timestamp and source offsets are retained in the knowledge record. No full transcript is copied, no AI API called. Records remain marked unverified and fictional examples remain isolated. Return to the archived message from supported knowledge detail pages (only on the device with the matching frozen archive).
- Archive storage and existing bank schema unchanged. The optional per-record archiveRef survives bank backup/restore; curated records may be included in an explicit future cloud save or copy, but the archive remains local. No database migration. Prior versions may omit archiveRef if they rewrite a backup.

## V0.012 — Conversation bookshelf
- Group frozen transcripts by numbered prefix (e.g. P155-01, P155-02, P155-10), with numeric volume ordering, newest reading/archive order within each project, personal/example segregation, and unnumbered archive grouping. Filter by project, reading status, title/code; optional local full-text search.
- Navigate to previous/next volume of the same project and scope. Chapter index uses user messages as chapter starts; initial assistant-only material gets its own chapter. Show annotation counts and jump to the message.
- Each message has a manual reading bookmark. Reopen at the saved message, mark finished explicitly, or reset. Bookmarks are not measured reading time or automatic completion. Optional reading metadata persists in IndexedDB and archive backup; older archives remain valid.
- No cloud or extension changes; transcripts and bookmarks remain local, unencrypted. No change to the curated knowledge bank schema.

## V0.013 — Personal reading index
- In Conversation Reader, choose Personal reading index. Group excerpts by project and volume, in original message/offset order; chapter and message locators are included. Personal scope by default, with examples visibly separated. Filter by project, volume, color, and literal search across title/code/quote/note.
- Three viewing modes: highlights plus notes, highlights only, and personal notes only (omits empty notes). Return to the matching frozen original message.
- Copy or export every matching item in the current view, including results beyond the visible 100-item page, as plain text. Include the volume code/title, frozen timestamp and message locator; no source URLs or unselected transcript. Export is unencrypted and not an archive backup. No automatic AI summary, cloud transmission, additional data storage or schema change.

## V0.014 — Private cloud conversation library (pilot)
- Sign in with the same authorized P155/P130 account and open Conversation Reader. The account's cloud archive is separated from the local IndexedDB archive and the curated knowledge snapshot. Explicitly freeze an imported conversation, restore archive JSON, or choose Copy a local volume and confirm upload. The local original stays unchanged. No automatically uploaded transcripts.
- An individual volume's highlights, notes, and manual bookmarks save immediately on explicit user actions. Reload or open the reader on a second signed-in device to read changes. No background realtime sync or automatic merge. Conflict rejects stale revision writes; keep unsaved notes before refresh. Cloud and local copies do not synchronize with one another.
- RPC list returns code/revision/size; individual volumes loaded on entering reader, cache by revision in memory only. Frozen original is uploaded once and never updated; update payload contains only annotations and reading metadata. A global sequence prevents revision reuse after deletion/recreation. Cloud limit 60 volumes and 20 MB total, server 1.8 MB per volume (client conservative 1.7 MB); no automatic deletion.
- Database uses non-exposed p155_data schema with RLS enabled and no direct anon/authenticated table grants. Public invoker RPC delegates to private definer with explicit auth.uid and existing P155 allowlist. Anonymous execute revoked. No service-role key in client; no changes to shared Auth or existing knowledge RPCs. Server-side storage is NOT end-to-end encrypted; project administrators can access content. Auth token and cloud archive cache are memory-only. Do not use sensitive data during pilot.
- Deployment migration order: P155_cloud_archive_v014.sql then P155_cloud_archive_revision_v014.sql; P155_cloud_archive_v014_test.sql is a rollback-only synthetic SQL acceptance test, not a migration (sequence gaps are expected). Test does not verify real-account login or actual two-device usability.
- Manual acceptance: A signs in, copies a fictional local archive, marks and saves; B signs in with same account, opens reader, observes marks, changes bookmark and saves; A attempts stale update without reloading, server must reject; then refresh A and confirm B's bookmark. Sign out and confirm local archive is unchanged.

## V0.015 — Library backup, capacity and conflict recovery
- Back up the complete current workspace archive library (local or signed-in cloud), including fictional examples, frozen messages, annotations and reading bookmarks. Separate p155.archive-library.v1 JSON, unencrypted; no curated knowledge bank changes. 50 MiB / 1,000 volumes per bundle; individual backups remain available.
- Restore previews code collisions, with explicit Select all / Deselect all, default no selections. Existing IDs never overwritten, including concurrent collisions. Restore is independent per volume, not transactional as a batch. Counts added/skipped/not completed and lists failed codes; stops on non-conflict cloud write errors. Retry the same backup to add remaining volumes after checking the result.
- Shows estimated UTF-8 JSON size and archive counts, cloud pilot limits and most recent read time. Estimates differ from PostgreSQL's authoritative size accounting.
- An attempted cloud update rejected by RPC (including transport errors with uncertain outcome) keeps the candidate revision in session memory. Download full archive JSON or explicitly choose a different code to save a separate volume. No automatic merge, no overwrite. Updates are blocked while recovery draft exists; switching account / reloading bank asks before discarding. Browser close/refresh warns; the draft is not persisted (download before leaving). Existing cloud copies and local archives remain separate.
- No database migration or API change. Nine regression suites plus library backup, restore plan and recovery-copy tests. Actual authenticated dual-device usability still requires user acceptance.

## V0.016 — Cross-volume topic reading
- Conversation Reader > Cross-volume topic reading searches actual frozen message text plus existing annotation quotes/notes, with AND/OR, personal/example, project and source filters. It groups by volume and original message index (one card per message); only matching annotations appear, and long original text is excerpted. Matches are NFKC/case-insensitive literal substrings, not AI semantic retrieval. Every result jumps to the matching frozen source message, with a return button.
- Save a named dynamic search profile (criteria, not a copy of results). Local profiles persist separately in browser localStorage; cloud profiles intentionally stay in session memory, not in browser storage or Supabase. Export/import portable criteria-only JSON to move profiles between devices; name/ID collisions skip, no overwrite, maximum 100 profiles. Cloud profile changes warn before sign-out/reload until exported; the files are unencrypted and may contain personal keywords. Topic profiles are separate from archive-library and bank backup files.
- No transcript or note content is sent by the new search; existing cloud archive reads and access controls remain unchanged. No schema or extension changes.

## V0.017 — Cloud session expiry hotfix
- A successful synthetic two-message archive create/get SQL test rolled back. Real archive endpoint logs showed HTTP 401 after earlier successful reads. Keep both access and rotating refresh tokens in memory only (no localStorage/sessionStorage). On explicit 401, single-flight refresh via Supabase Auth, then retry that rejected RPC once; no retry for network errors/ambiguous writes, permission errors, or 5xx. Account scope guard and explicit logout remain.
- More specific expired-session message, freeze-in-progress feedback and duplicate-submit protection. Original JSON import accepts the unchanged V0.0.8 schema. No database or extension modifications. This hotfix takes precedence over the planned timeline feature.

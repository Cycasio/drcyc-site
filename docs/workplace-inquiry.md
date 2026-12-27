# 企業臨場健康服務洽詢表

企業服務主頁及試算器使用同一張洽詢表。只需留下電子郵件或電話，並填寫 500 字以內的問題。稱呼和公司資料均可選填。帶入試算結果會展開公司資料。試算、帶入資料與驗證欄位都不寄信。一般靜態預覽及 Pages 預覽只示範填表流程，不傳送內容，不載入驗證元件。只有 127.0.0.1 的本機測試伺服器在表單明確加上 data-local-inbox 時，才能使用本機試寄功能。正式站的寄信功能預設關閉，設定不足時保留電子郵件及 Facebook 聯絡方式。

## 本機試寄與正式寄送的區別

本機預覽如顯示「寄到本機測試信箱」，只可用虛構資料。由本機伺服器接收同一份 JSON、使用相同的表單驗證及郵件內容，將測試郵件送到不能轉寄的暫存信箱，收到後才允許檢視本機信件。試寄需檢查主旨、內文及電子郵件回覆地址，僅填電話時不得設定回覆地址。正式和一般預覽皆不加入本機測試標記。不得將測試伺服器、模擬驗證或暫存郵件打包上線。

Cloudflare 的 delivered 代表收件端已接受郵件，仍須確認收件匣。queued 表示排隊中。這兩種情況都顯示「您的洽詢已送出」，統計仍分開記錄。permanent_bounces 及 suppressed_recipients 表示未能交付。結果矛盾、逾時或不明時不得自動重送。測試信件需確認實際收到才算通過外部收件驗收。

## 正式啟用前

- 先確認收件信箱仍為官網公開的 cyc@edfm.org。確認這個信箱已列為 [Cloudflare 驗證過的收件地址](https://developers.cloudflare.com/email-service/configuration/destination-addresses/)，並確認 drcyc.io 可以透過 [Email Sending](https://developers.cloudflare.com/email-service/get-started/send-emails/) 寄信。寄件地址固定為 workplace@drcyc.io。若需新增網域紀錄，應先檢查現有郵件服務並另外取得同意。
- 正式站使用限 www.drcyc.io 的 Turnstile Managed 元件。後端會[核對驗證結果、網域及動作](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)。建議在網域層對兩個版本的送件路徑（含尾端斜線及不含尾端斜線）另設 POST 速率限制，保留其他頁面原有規則。
- 僅在 Pages 的 Production 設定 INQUIRY_ACCOUNT_ID、INQUIRY_SITE_KEY。INQUIRY_TURNSTILE_SECRET 及 INQUIRY_EMAIL_TOKEN 應使用加密的伺服器端機密設定。寄信用的權限僅限本帳號的 Email Sending，勿沿用網站發布權限。勿在聊天、版本庫或紀錄中填入任何金鑰值。
- 確認設定與上線授權後才將 INQUIRY_ENABLED 設為 true，並依網站發布程序套用。正式網站的 GET /api/workplace-inquiry 只會傳回公開的驗證元件識別碼。若需暫停，將此開關關閉並重新套用，網站仍可顯示其他聯絡方式。

## 驗收

1. 本機執行 npm test、npm run check:functions、npm run build、npm run check:release-stage。另依現有流程比對統計功能開啟與關閉的產出。自動化檢查限用虛構資料，外部寄信服務均以測試替身隔離。
2. 確認兩個預覽頁的「模擬送出」不觸發任何寄信或統計請求。走過試算、帶入、修改、重填，檢查不會夾帶修改前的人數。正式設定啟用後確認瀏覽器安全政策允許這兩頁載入驗證元件。
3. 取得測試寄信同意後，只寄一封不含敏感資訊的測試信。以收件匣實際收到郵件、可回覆指定的測試地址為準。[郵件服務回應](https://developers.cloudflare.com/email-service/api/send-emails/rest-api/)中的 queued 只代表排隊中。逾時或回應不完整時先確認是否已送達，避免重複寄信。
4. 網站不儲存表單內容。統計啟用時，伺服器依固定代碼統計送件結果，收件信箱另有郵件。避免開啟請求內容紀錄，驗收文件只記錄結果及時間。

## 企業洽詢週報與月報

週報採臺灣時間週一零時至下週一零時前，月報採每月一日零時至下月一日零時前。兩份查詢範例都使用 UTC，請將起訖時間各減八小時，並使用相同期間。試算器與洽詢區的連結點擊只代表有人點選，同頁同一類連結只計一次。

- 入口點擊使用 scripts/workplace-report.sql，試算器為 workplace_estimator，洽詢區為 workplace_contact。
- 表單送件使用 scripts/workplace-inquiry-report.sql。依企業頁（workplace）、試算頁（wh_estimate）分列。送件嘗試次數為 delivered、queued、rejected、unknown 加總。驗證服務無法使用（unavailable）另列，尚未發送郵件。格式錯誤、驗證未通過或服務未啟用的請求不列入。
- delivered 是郵件服務當下回報送達。queued 仍在排隊，rejected 未獲接受，unknown 無法確定結果，均不可當成實際收件。不要為了統計自動重寄。
- 實際收件請由信箱管理者按同一期間、官網寄件地址及主旨查詢，逐封計數，扣除測試信。每週另計有效企業洽詢，同一件洽詢的重複來信只算一次，扣除測試、垃圾信和非企業洽詢。只記下合計，未核對時請留白。收件可能跨月，統計可能抽樣或因隱私設定而缺漏，不能逐人比對或當成簽約數。

兩個統計開關都開啟且有資料集綁定時才記錄結果。表單送件只額外附固定頁面代碼，不新增請求。預覽版、啟用 DNT 或 GPC 的瀏覽器不參與。統計未啟用或發生錯誤不影響寄信。

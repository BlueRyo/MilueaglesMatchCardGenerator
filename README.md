# 美樂鷹比賽資訊卡製作器

使用 Fabric.js 編輯 `Assets/backgrounds/` 中的底圖，產生 1920 × 1080 PNG 比賽資訊卡。預設底圖為 `Assets/backgrounds/template.jpg`。

直接在 Chrome 開啟專案根目錄的 `index.html`，頁面會導向已打包的 `dist/index.html`。這個檔案包含底圖、程式與樣式，可離線使用。修改原始碼後，先執行 `npm run build` 更新它。

## 執行

```powershell
npm ci
npm run dev
```

開啟終端機顯示的本機網址。正式建置使用 `npm run build`，輸出在 `dist/`。

輸入對手隊名、選擇美樂鷹先攻或後攻、比賽日期及時間後，可從「底圖」下拉選單切換圖片，在預覽圖分別拖曳對戰組合、日期與時間文字框，拉動左右控制點調整寬度。取消勾選「顯示美樂鷹隊」時，對戰文字只顯示對手隊名。日期與時間各有「顯示」開關；關閉後，卡片不顯示該文字，也不要求填寫該欄位。可在文字樣式頁籤分別調整三個文字框的文字大小、顏色、粗體、斜體、外框顏色與外框寬度。時間使用 00–23 時的 24 小時制，分鐘以 5 分鐘為間隔。點擊「下載 PNG 資訊卡」取得圖片。

可用「自行上傳底圖」選擇 `.jpg`、`.jpeg`、`.png` 或 `.webp` 圖片，立即套用到預覽和下載的卡片；上傳圖片只保留在目前頁面，重新載入後需再次選擇。也可將圖片放入 `Assets/backgrounds/`，再執行 `npm run build`，讓它成為內建下拉選項並內嵌到離線 HTML。瀏覽器無法直接列出任意本機資料夾，因此新增或移除內建底圖後都需重新建置。底圖會縮放至卡片尺寸，建議使用 16:9 圖片。

文字樣式可分別選擇字體，預設為微軟正黑體（`Microsoft JhengHei`）。內建選項中的字體需由瀏覽器所在裝置提供；也可上傳 TTF、OTF、WOFF 或 WOFF2 字型檔，套用到目前選取的文字。上傳字體只保留在目前頁面，重新載入後需再次選擇。請使用有權使用的字型檔；專案沒有重新散布字型。

## GitHub Pages

倉庫中的 `.github/workflows/pages.yml` 會在推送 `main` 時執行 `npm ci`、建置與離線檔驗證，並將 `dist/` 發布到 GitHub Pages。

第一次使用時，到 GitHub 倉庫的 **Settings → Pages**，在 **Build and deployment → Source** 選擇 **GitHub Actions**。接著到 **Actions → Deploy GitHub Pages** 檢查部署結果。完成後網址為 `https://blueryo.github.io/MilueaglesMatchCardGenerator/`。
